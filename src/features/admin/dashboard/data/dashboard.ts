/**
 * The dashboard has **no mock data of its own.** Every number on the screen is
 * derived from the same modules the grids read, so a count here can never
 * disagree with the screen it links to. Like Analytics, the dashboard is a
 * consumer of the pipeline, not a step in it.
 *
 * (Analytics is the exception that proves the rule: it still has its own
 * `data/analytics.ts`, so its figures are *not* in step with these. See the
 * open question in the context doc.)
 *
 * **Time anchoring.** These selectors take the real `now`. The mock datasets are
 * anchored to September 2026, so as they age the "upcoming" panels empty out.
 * That is the mocks going stale, not the code being wrong — refresh the dates in
 * the feature data modules, or replace them with a real API.
 */

import type { Job } from '@/features/admin/jobs/api'
import type { Candidate, PipelineStage } from '@/features/admin/candidates/api'
import {
  orderedStageKeys,
  stageLabel,
  type PipelineStageConfig,
} from '@/features/admin/candidates/pipeline-stage-config-api'
import type { Interview } from '@/features/admin/interviews/api'
import type { Offer } from '@/features/admin/offers/api'
import type { Hire } from '@/features/admin/onboarding/api'
import { daysBetween, isSameDay, parseLocal } from '@/lib/utils'

/* -------------------------------------------------------------------------- */
/* Dates                                                                       */
/* -------------------------------------------------------------------------- */

// `parseLocal`/`daysBetween`/`isSameDay` used to live here — this was the first
// screen that needed date arithmetic. Promoted to `@/lib/utils` once the
// seeker portal needed the same fix; re-exported so existing imports from this
// module keep working.
export { daysBetween, isSameDay, parseLocal }

/* -------------------------------------------------------------------------- */
/* Pipeline                                                                    */
/* -------------------------------------------------------------------------- */

/** Stages where a candidate is still in play; the other two are terminal. */
export const ACTIVE_STAGES: PipelineStage[] = [
  'Applied',
  'Screening',
  'Interview',
  'Offer',
]

export type StageCount = {
  stage: PipelineStage
  /** This company's display label (Settings → Pipeline stages), falling back
   * to the canonical enum string while that hasn't loaded. */
  label: string
  count: number
  /** Share of the active pipeline, 0–1. Terminal stages get 0. */
  share: number
}

/** `stageConfig` is this company's `PipelineStageConfig` (from
 * `usePipelineStageConfig`) — it drives display order/label only, matching
 * (`ACTIVE_STAGES.includes`, `candidate.stage === stage`) always stays keyed
 * to the canonical `PipelineStage` enum. Omit it to get the canonical
 * order/labels, same as before this took a second parameter. */
export function pipelineByStage(
  candidates: Candidate[],
  stageConfig?: PipelineStageConfig[],
): StageCount[] {
  const activeTotal = candidates.filter((candidate) =>
    ACTIVE_STAGES.includes(candidate.stage),
  ).length

  return orderedStageKeys(stageConfig).map((stage) => {
    const count = candidates.filter(
      (candidate) => candidate.stage === stage,
    ).length
    return {
      stage,
      label: stageLabel(stageConfig, stage),
      count,
      share:
        activeTotal > 0 && ACTIVE_STAGES.includes(stage)
          ? count / activeTotal
          : 0,
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Headline counts                                                             */
/* -------------------------------------------------------------------------- */

/** How far ahead the "upcoming" panels and the interview tile look. */
export const UPCOMING_DAYS = 7

export type DashboardSummary = {
  openRequisitions: number
  openings: number
  activeCandidates: number
  inInterview: number
  upcomingInterviews: number
  interviewsToday: number
  offersOut: number
  offersAwaitingApproval: number
}

/**
 * `jobs`/`candidates`/`interviews`/`offers` are now real, company-scoped
 * fetches (`useJobs`/`useCandidates`/`useInterviews`/`useOffers`) rather than
 * global mock arrays — passed in rather than imported, since a `STAFF`
 * session's own API access is already forced to one company server-side.
 * Every figure on this screen is therefore genuinely company-scoped now.
 */
export function summarise(
  now: Date,
  jobs: Job[],
  candidates: Candidate[],
  interviews: Interview[],
  offers: Offer[],
): DashboardSummary {
  const open = jobs.filter((job) => job.status === 'Open')
  const upcoming = upcomingInterviews(now, interviews)

  return {
    openRequisitions: open.length,
    openings: open.reduce((total, job) => total + job.openings, 0),
    activeCandidates: candidates.filter((candidate) =>
      ACTIVE_STAGES.includes(candidate.stage),
    ).length,
    inInterview: candidates.filter(
      (candidate) => candidate.stage === 'Interview',
    ).length,
    upcomingInterviews: upcoming.length,
    interviewsToday: upcoming.filter((interview) =>
      isSameDay(parseLocal(interview.scheduledAt), now),
    ).length,
    // "Out" means the candidate or an approver is holding it, not us.
    offersOut: offers.filter(
      (offer) =>
        offer.status === 'Sent' || offer.status === 'Pending approval',
    ).length,
    offersAwaitingApproval: offers.filter(
      (offer) => offer.status === 'Pending approval',
    ).length,
  }
}

/* -------------------------------------------------------------------------- */
/* Upcoming interviews                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Interviews from today through the next `days` days, soonest first. Cancelled
 * rounds are dropped — nobody needs to prepare for them.
 */
export function upcomingInterviews(
  now: Date,
  interviews: Interview[],
  days: number = UPCOMING_DAYS,
): Interview[] {
  return interviews
    .filter((interview) => {
      if (interview.status === 'Cancelled') return false
      const offset = daysBetween(now, parseLocal(interview.scheduledAt))
      return offset >= 0 && offset <= days
    })
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}

/* -------------------------------------------------------------------------- */
/* Needs attention                                                             */
/* -------------------------------------------------------------------------- */

/** An application with no movement for this long is treated as stalled. */
export const STALE_DAYS = 14

export type AttentionItem = {
  id: string
  label: string
  /** Why it matters, in one clause. */
  detail: string
  count: number
  /** The screen that can actually resolve it. */
  to: string
  urgent: boolean
}

/**
 * Only the things a person can act on today, each pointing at the screen that
 * resolves it. Items with a count of zero are dropped rather than shown as "0" —
 * a dashboard full of zeroes teaches people to stop reading it.
 */
export function needsAttention(
  now: Date,
  candidates: Candidate[],
  interviews: Interview[],
  offers: Offer[],
  hires: Hire[],
): AttentionItem[] {
  const stalled = candidates.filter(
    (candidate) =>
      ACTIVE_STAGES.includes(candidate.stage) &&
      daysBetween(parseLocal(candidate.lastActivity), now) >= STALE_DAYS,
  ).length

  const items: AttentionItem[] = [
    {
      id: 'offer-approvals',
      label: 'Offers awaiting approval',
      detail: 'Blocked until the approval chain completes.',
      count: offers.filter((offer) => offer.status === 'Pending approval')
        .length,
      to: '/admin/offers',
      urgent: true,
    },
    {
      id: 'scorecards',
      label: 'Interviews awaiting feedback',
      detail: 'The panel has met but not all scorecards are in.',
      count: interviews.filter(
        (interview) => interview.status === 'Awaiting feedback',
      ).length,
      to: '/admin/interviews',
      urgent: false,
    },
    {
      id: 'stalled',
      label: 'Stalled applications',
      detail: `No movement in ${STALE_DAYS} days or more.`,
      count: stalled,
      to: '/admin/candidates',
      urgent: true,
    },
    {
      id: 'onboarding-blocked',
      label: 'Onboarding blocked',
      detail: 'A hire cannot reach day one as things stand.',
      count: hires.filter((hire) => hire.status === 'Blocked').length,
      to: '/admin/onboarding',
      urgent: true,
    },
    {
      id: 'hris-failed',
      label: 'HRIS sync failures',
      detail: 'The employee record was rejected by the connector.',
      count: hires.filter((hire) => hire.hrisSync === 'Failed').length,
      to: '/admin/settings/integrations',
      urgent: false,
    },
  ]

  return items.filter((item) => item.count > 0)
}

/* -------------------------------------------------------------------------- */
/* Recent activity                                                             */
/* -------------------------------------------------------------------------- */

/**
 * The applications that moved most recently.
 *
 * `lastActivity` is a date, not an event log — it says *when* something last
 * happened, not what. So this panel reports the stage an application is in now
 * and when it last moved, and claims nothing more than the data supports.
 */
export function recentActivity(candidates: Candidate[], limit = 6): Candidate[] {
  return [...candidates]
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity))
    .slice(0, limit)
}
