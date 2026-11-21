import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { PipelineStage, RejectionReason } from '@/features/admin/candidates/api'
import { periodQuery } from '@/lib/reporting-period'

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
  /** Echoed by the API so the screen describes the window it was actually
   * given rather than the one it thinks it asked for. */
  from: string
  to: string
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

/**
 * Takes two absolute instants rather than a day count, because "this year"
 * is not a number of days and resolving it has to happen where the
 * viewer's timezone is known — see `lib/reporting-period`.
 */
export function usePipelineReport(companyId: string, period: { from: Date; to: Date }) {
  return useQuery({
    queryKey: [
      'analytics-pipeline',
      companyId,
      period.from.toISOString(),
      period.to.toISOString(),
    ] as const,
    queryFn: () =>
      apiFetch<PipelineReport>(
        `/analytics/pipeline?companyId=${encodeURIComponent(companyId)}&${periodQuery(period)}`,
      ),
    enabled: companyId !== '',
  })
}
