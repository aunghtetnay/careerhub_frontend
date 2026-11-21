/**
 * Real analytics, computed client-side from the same `Candidate`/`Offer`/
 * `Hire` records every other admin screen already fetches — no dedicated
 * backend aggregation endpoint, the same "compute a derived view over real
 * entities" precedent `features/admin/matching/data/matching.ts` already
 * established. `computeAnalyticsSlice` is a pure function of whatever the
 * page already has in hand via `useCandidates`/`useOffers`/`useHires`.
 *
 * What's left here is everything derivable in the browser from lists this
 * screen already has: hires over time, hires by source, and the KPI tiles.
 *
 * **The funnel, time-in-stage and time-to-hire used to live here too, and
 * no longer do.** They were approximations forced by there being no
 * stage-transition log: the funnel inferred "reached this stage" from each
 * candidate's *current* stage, which cannot tell someone who interviewed and
 * was rejected from someone who never interviewed; time-in-stage measured
 * the dwell of candidates sitting in a stage right now rather than how long
 * the stage takes to complete; and time-to-hire used `createdAt` →
 * `lastActivity`, i.e. "roughly when they were hired". `CandidateStageEvent`
 * now records the real thing, so all three come from
 * `GET /analytics/pipeline` — see `pipeline-report-api.ts`.
 *
 * **The KPI tiles have moved too, to `GET /analytics/summary`.** They were
 * computed here from `useCandidates`/`useOffers`/`useHires`, which meant
 * downloading every candidate, offer and hire in the account to render four
 * numbers — and two of them were approximations for want of a date the
 * schema did not record. `Offer.status` carries no timestamp, so the accept
 * rate was bucketed by `updatedAt`, which moves whenever anyone edits an
 * offer; `Offer.sentAt`/`decidedAt` now record the real moments. See
 * `summary-api.ts`.
 *
 * There is no backend concept of a hiring "target" (no such feature exists),
 * so the mock's old "Hires vs target" comparison is gone — this screen now
 * shows hires per month on their own.
 */

import type { Candidate } from '@/features/admin/candidates/api'
import { SOURCES, type Source } from '@/features/admin/candidates/api'
import type { Hire } from '@/features/admin/onboarding/api'

export type FunnelStage = {
  stage: string
  /** This company's display label (Settings → Pipeline stages). The API's
   * canonical stage order is what the funnel actually progresses through;
   * this only changes what is shown. */
  label: string
  candidates: number
  /** Percent of the previous stage that reached this one. */
  conversion: number
}

export type MonthlyHires = {
  month: string
  hires: number
}

export type SourceRow = {
  source: string
  hires: number
  applicants: number
}

export type StageDuration = {
  stage: string
  /** This company's display label (Settings → Pipeline stages). */
  label: string
  days: number
}

export type AnalyticsSlice = {
  hiresOverTime: MonthlyHires[]
  sources: SourceRow[]
}

function inRange(value: string, start: Date, end: Date): boolean {
  const time = new Date(value).getTime()
  return time >= start.getTime() && time < end.getTime()
}

/**
 * One bucket per calendar month the period touches, so the chart's x-axis
 * is the period the viewer chose rather than a fixed six or twelve. A
 * period shorter than a month still gets the one month it falls in.
 *
 * The year is in the label whenever the span crosses one — twelve months
 * labelled Jan…Dec are ambiguous the moment the window is "last 12 months"
 * rather than a calendar year.
 */
function computeHiresOverTime(hires: Hire[], from: Date, to: Date): MonthlyHires[] {
  const buckets: MonthlyHires[] = []
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1)
  const spansYears = from.getFullYear() !== new Date(to.getTime() - 1).getFullYear()

  while (cursor.getTime() < to.getTime()) {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    const count = hires.filter((h) => {
      const created = new Date(h.createdAt)
      return created >= cursor && created < next
    }).length
    buckets.push({
      month: cursor.toLocaleString('en-US', {
        month: 'short',
        ...(spansYears ? { year: '2-digit' as const } : {}),
      }),
      hires: count,
    })
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return buckets
}

function computeSources(candidates: Candidate[], start: Date, end: Date): SourceRow[] {
  const inWindow = candidates.filter((c) => inRange(c.createdAt, start, end))
  return SOURCES.map((source: Source) => {
    const group = inWindow.filter((c) => c.source === source)
    return {
      source,
      applicants: group.length,
      hires: group.filter((c) => c.stage === 'Hired').length,
    }
  })
}

export function computeAnalyticsSlice(
  candidates: Candidate[],
  hires: Hire[],
  period: { from: Date; to: Date },
): AnalyticsSlice {
  return {
    hiresOverTime: computeHiresOverTime(hires, period.from, period.to),
    sources: computeSources(candidates, period.from, period.to),
  }
}
