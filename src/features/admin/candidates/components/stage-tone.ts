import type { StatusTone } from '@/components/data-table'
import type { PipelineStage } from '../api'

/**
 * One tone per pipeline stage, kept beside the field it describes. The ATS grid
 * and the dashboard's pipeline panel both read this, so a stage looks the same
 * wherever it is shown.
 */
export const STAGE_TONE: Record<PipelineStage, StatusTone> = {
  Applied: 'neutral',
  Screening: 'info',
  Interview: 'accent',
  Offer: 'warning',
  Hired: 'success',
  Rejected: 'danger',
}
