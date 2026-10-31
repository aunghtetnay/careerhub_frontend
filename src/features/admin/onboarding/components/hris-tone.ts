import type { StatusTone } from '@/components/data-table'
import type { HrisSync } from '../api'

/**
 * One tone per HRIS sync state, kept beside the field it describes. The
 * onboarding grid and the Settings → HRIS Integration screen both read this, so
 * a state looks the same wherever it is shown.
 */
export const HRIS_TONE: Record<HrisSync, StatusTone> = {
  'Not started': 'neutral',
  Pending: 'warning',
  Synced: 'success',
  Failed: 'danger',
}
