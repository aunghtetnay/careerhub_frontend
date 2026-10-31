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
 * The `timeToHire` KPI tile is still assembled here (for its shape and its
 * period-over-period delta) and its value is overridden by the page with the
 * real median.
 *
 * There is no backend concept of a hiring "target" (no such feature exists),
 * so the mock's old "Hires vs target" comparison is gone — this screen now
 * shows hires per month on their own.
 */

import type { Candidate } from '@/features/admin/candidates/api'
import { SOURCES, type Source } from '@/features/admin/candidates/api'
import type { Hire } from '@/features/admin/onboarding/api'
import type { Offer } from '@/features/admin/offers/api'

export const DATE_RANGES = ['Last 6 months', 'Last 12 months'] as const
export type DateRange = (typeof DATE_RANGES)[number]

export type Kpi = {
  key: string
  label: string
  value: string
  /** Signed change vs the previous period of the same length. */
  delta: number
  deltaLabel: string
  /** Whether a rise is good — time-to-hire going up is bad, accept rate is good. */
  higherIsBetter: boolean
}

/**
 * The funnel chart's props. The numbers come from `GET /analytics/pipeline`
 * now, not from this file — this type stays here because it is the contract
 * between the page and `FunnelChart`, and both live in this feature.
 */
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
  kpis: Kpi[]
  hiresOverTime: MonthlyHires[]
  sources: SourceRow[]
}

const DAY_MS = 24 * 60 * 60 * 1000
export const RANGE_DAYS: Record<DateRange, number> = {
  'Last 6 months': 182,
  'Last 12 months': 365,
}
function daysBefore(date: Date, days: number): Date {
  return new Date(date.getTime() - days * DAY_MS)
}

function inRange(value: string, start: Date, end: Date): boolean {
  const time = new Date(value).getTime()
  return time >= start.getTime() && time < end.getTime()
}

function daysBetween(start: string, end: Date | string): number {
  return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / DAY_MS)
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function timeToHireDays(candidates: Candidate[], start: Date, end: Date): number | null {
  const hired = candidates.filter((c) => c.stage === 'Hired' && inRange(c.lastActivity, start, end))
  if (hired.length === 0) return null
  return Math.round(median(hired.map((c) => daysBetween(c.createdAt, c.lastActivity))))
}

function acceptRatePct(offers: Offer[], start: Date, end: Date): number {
  const decided = offers.filter(
    (o) => (o.status === 'Accepted' || o.status === 'Declined') && inRange(o.updatedAt, start, end),
  )
  if (decided.length === 0) return 0
  const accepted = decided.filter((o) => o.status === 'Accepted').length
  return Math.round((accepted / decided.length) * 100)
}

function computeKpis(
  candidates: Candidate[],
  offers: Offer[],
  hires: Hire[],
  range: DateRange,
  now: Date,
): Kpi[] {
  const days = RANGE_DAYS[range]
  const currentStart = daysBefore(now, days)
  const previousStart = daysBefore(currentStart, days)

  const timeToHireNow = timeToHireDays(candidates, currentStart, now)
  const timeToHirePrev = timeToHireDays(candidates, previousStart, currentStart)
  const timeToHireDelta = timeToHireNow === null || timeToHirePrev === null ? 0 : timeToHireNow - timeToHirePrev

  const acceptNow = acceptRatePct(offers, currentStart, now)
  const acceptPrev = acceptRatePct(offers, previousStart, currentStart)
  const acceptDelta = acceptNow - acceptPrev

  const activeNow = candidates.filter((c) => c.stage !== 'Hired' && c.stage !== 'Rejected').length
  // No history of past active counts (`stage` is a current-value field), so
  // the delta here is "how many joined the active pool this period" — a real
  // growth signal, not a true then-vs-now comparison.
  const newActive = candidates.filter(
    (c) => c.stage !== 'Hired' && c.stage !== 'Rejected' && inRange(c.createdAt, currentStart, now),
  ).length

  const hiresNow = hires.filter((h) => inRange(h.createdAt, currentStart, now)).length
  const hiresPrev = hires.filter((h) => inRange(h.createdAt, previousStart, currentStart)).length
  const hiresDelta = hiresNow - hiresPrev

  return [
    {
      key: 'timeToHire',
      label: 'Median time to hire',
      value: `${timeToHireNow ?? 0} days`,
      delta: timeToHireDelta,
      deltaLabel:
        timeToHireDelta === 0
          ? 'No change'
          : `${Math.abs(timeToHireDelta)} days ${timeToHireDelta < 0 ? 'faster' : 'slower'}`,
      higherIsBetter: false,
    },
    {
      key: 'acceptRate',
      label: 'Offer accept rate',
      value: `${acceptNow}%`,
      delta: acceptDelta,
      deltaLabel: `${Math.abs(acceptDelta)} pts`,
      higherIsBetter: true,
    },
    {
      key: 'activeCandidates',
      label: 'Active candidates',
      value: activeNow.toLocaleString(),
      delta: newActive,
      deltaLabel: `${newActive} more`,
      higherIsBetter: true,
    },
    {
      key: 'hires',
      label: 'Hires',
      value: hiresNow.toLocaleString(),
      delta: hiresDelta,
      deltaLabel: `${Math.abs(hiresDelta)} ${hiresDelta < 0 ? 'fewer' : 'more'}`,
      higherIsBetter: true,
    },
  ]
}

function computeHiresOverTime(hires: Hire[], months: number, now: Date): MonthlyHires[] {
  const buckets: MonthlyHires[] = []
  for (let i = months - 1; i >= 0; i--) {
    const bucketDate = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const nextBucketDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const count = hires.filter((h) => {
      const created = new Date(h.createdAt)
      return created >= bucketDate && created < nextBucketDate
    }).length
    buckets.push({ month: bucketDate.toLocaleString('en-US', { month: 'short' }), hires: count })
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
  offers: Offer[],
  hires: Hire[],
  range: DateRange,
  now: Date = new Date(),
): AnalyticsSlice {
  const days = RANGE_DAYS[range]
  const start = daysBefore(now, days)

  return {
    kpis: computeKpis(candidates, offers, hires, range, now),
    hiresOverTime: computeHiresOverTime(hires, range === 'Last 6 months' ? 6 : 12, now),
    sources: computeSources(candidates, start, now),
  }
}
