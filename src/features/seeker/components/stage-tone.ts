import type { StatusTone } from '@/components/data-table'
import type { ApplicationStage, InterviewStatus, OfferStatus } from '../data/api'

/**
 * Same pattern as `admin/candidates/components/stage-tone.ts` — one tone map
 * per status field, kept beside the data it describes. `APPLICATION_STAGE_TONE`
 * intentionally matches that admin module's own `STAGE_TONE` values (same
 * canonical `PipelineStage` enum, viewed from the candidate's side of the
 * same pipeline), not redefined against it — each module still owns its own
 * copy, same as every other enum-adjacent constant in this codebase.
 */
export const APPLICATION_STAGE_TONE: Record<ApplicationStage, StatusTone> = {
  Applied: 'neutral',
  Screening: 'info',
  Interview: 'accent',
  Offer: 'warning',
  Hired: 'success',
  Rejected: 'danger',
}

export const INTERVIEW_STATUS_TONE: Record<InterviewStatus, StatusTone> = {
  'Needs scheduling': 'warning',
  Scheduled: 'info',
  'Awaiting feedback': 'warning',
  Completed: 'success',
  Cancelled: 'neutral',
  'No-show': 'danger',
}

export const OFFER_STATUS_TONE: Record<OfferStatus, StatusTone> = {
  Sent: 'warning',
  Accepted: 'success',
  Declined: 'danger',
  Expired: 'neutral',
  Withdrawn: 'neutral',
}
