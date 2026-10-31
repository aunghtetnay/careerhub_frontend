import type { StatusTone } from '@/components/data-table'
import type { InterviewStatus } from '../api'

/** Lives beside the field it describes, same pattern `job-status-tone.ts` and
 * `onboarding/components/hris-tone.ts` set — both the grid and
 * `InterviewSummarySheet` read this so a status badge never looks different
 * between the two. */
export const STATUS_TONE: Record<InterviewStatus, StatusTone> = {
  'Needs scheduling': 'warning',
  Scheduled: 'info',
  'Awaiting feedback': 'warning',
  Completed: 'success',
  Cancelled: 'neutral',
  'No-show': 'danger',
}
