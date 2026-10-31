import type { StatusTone } from '@/components/data-table'
import type { OfferStatus } from '../api'

/**
 * Lives beside the field it describes, same pattern `job-status-tone.ts` and
 * `interview-status-tone.ts` set. Draft and Expired deliberately share the
 * neutral tone (both mean "nothing is live with the candidate right now");
 * Withdrawn joins them for the same reason — an employer-pulled offer is
 * equally no-longer-live, just for a third, distinct cause the label already
 * tells apart from the other two.
 */
export const STATUS_TONE: Record<OfferStatus, StatusTone> = {
  Draft: 'neutral',
  'Pending approval': 'warning',
  Sent: 'info',
  Accepted: 'success',
  Declined: 'danger',
  Expired: 'neutral',
  Withdrawn: 'neutral',
}
