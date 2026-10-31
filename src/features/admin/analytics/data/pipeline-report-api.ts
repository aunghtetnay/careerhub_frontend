import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { PipelineStage, RejectionReason } from '@/features/admin/candidates/api'

/**
 * `GET /analytics/pipeline` — the metrics that need stage *history*, which is
 * why they are computed server-side rather than derived in the browser like
 * the rest of this screen. Deriving them here would mean fetching every
 * candidate's full history on every page load.
 *
 * The distinction that matters: these answer "who ever reached Interview",
 * which a candidate's current stage cannot. Someone who interviewed and was
 * then rejected shows up in both the Interview count and the rejections.
 */
export type FunnelStep = {
  stage: PipelineStage
  reached: number
  conversionPct: number
}

export type ReportStageDuration = {
  stage: PipelineStage
  avgDays: number
  medianDays: number
  /** Completed spells behind the averages — shown so a mean over three
   * candidates is not mistaken for a trend. */
  samples: number
}

export type PipelineReport = {
  windowDays: number
  cohortSize: number
  funnel: FunnelStep[]
  timeInStage: ReportStageDuration[]
  timeToHire: { medianDays: number; avgDays: number; hires: number } | null
  rejections: { reason: RejectionReason | 'Unrecorded'; count: number }[]
  stalled: {
    thresholdDays: number
    byStage: { stage: PipelineStage; count: number }[]
    total: number
  }
}

export function usePipelineReport(companyId: string, days: number) {
  return useQuery({
    queryKey: ['analytics-pipeline', companyId, days] as const,
    queryFn: () =>
      apiFetch<PipelineReport>(
        `/analytics/pipeline?companyId=${encodeURIComponent(companyId)}&days=${days}`,
      ),
    enabled: companyId !== '',
  })
}
