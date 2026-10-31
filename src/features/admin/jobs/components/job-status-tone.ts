import type { StatusTone } from '@/components/data-table'
import type { JobStatus } from '../api'

/**
 * Lives beside the field it describes, same pattern `onboarding/components/
 * hris-tone.ts` and `candidates/components/stage-tone.ts` set — both the grid
 * and `JobSummarySheet` read this so a status badge never looks different
 * between the two.
 */
export const STATUS_TONE: Record<JobStatus, StatusTone> = {
  Open: 'success',
  Draft: 'neutral',
  Paused: 'warning',
  Closed: 'danger',
}
