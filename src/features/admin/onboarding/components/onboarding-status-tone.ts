import type { StatusTone } from '@/components/data-table'
import type { OnboardingStatus } from '../api'

/** Lives beside the field it describes, same pattern `hris-tone.ts` already
 * set for this feature — both the grid and `HireSummarySheet` read this so a
 * status badge never looks different between the two. Cancelled gets its own
 * neutral tone, distinct from Blocked's danger tone — "no longer live" vs.
 * "stuck, still trying" are different situations. */
export const STATUS_TONE: Record<OnboardingStatus, StatusTone> = {
  'Pre-boarding': 'neutral',
  'In progress': 'info',
  'Ready for day one': 'accent',
  Completed: 'success',
  Blocked: 'danger',
  Cancelled: 'neutral',
}
