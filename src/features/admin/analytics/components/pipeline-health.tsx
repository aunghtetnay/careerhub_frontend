import { AlertTriangle } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { REJECTION_REASON_LABEL, type RejectionReason } from '@/features/admin/candidates/api'
import { stageLabel, type PipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import type { PipelineReport } from '../data/pipeline-report-api'

/**
 * The two panels that are about acting, not measuring.
 *
 * "Stalled" is deliberately not a chart. It is a worklist — the answer to
 * "who do I pick up on Monday" — and a bar chart of it would look like
 * something to admire rather than something to clear.
 */
export function StalledPanel({
  stalled,
  stageConfig,
}: {
  stalled: PipelineReport['stalled']
  stageConfig: PipelineStageConfig[] | undefined
}) {
  const rows = stalled.byStage.filter((row) => row.count > 0)

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-medium">Stalled candidates</h3>
            <p className="pt-0.5 text-[12px] text-muted-foreground">
              No stage change in {stalled.thresholdDays}+ days. Current state, not the
              selected range — the oldest are exactly the ones a date filter would hide.
            </p>
          </div>
          <span className="shrink-0 text-2xl font-semibold tabular-nums">{stalled.total}</span>
        </div>

        {rows.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            Nothing has been sitting still that long.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rows.map((row) => (
              <li key={row.stage} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="flex min-w-0 items-center gap-2">
                  <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-amber-600" />
                  <span className="truncate">{stageLabel(stageConfig, row.stage)}</span>
                </span>
                <span className="shrink-0 tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Why candidates are being turned away, most common first. The whole reason
 * the reason field is an enum rather than free text — this panel cannot
 * exist over free text.
 */
export function RejectionReasonsPanel({
  rejections,
  windowDays,
}: {
  rejections: PipelineReport['rejections']
  windowDays: number
}) {
  const total = rejections.reduce((sum, row) => sum + row.count, 0)

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-medium">Why candidates were rejected</h3>
            <p className="pt-0.5 text-[12px] text-muted-foreground">
              Rejections in the last {windowDays} days, whenever the candidate applied.
            </p>
          </div>
          <span className="shrink-0 text-2xl font-semibold tabular-nums">{total}</span>
        </div>

        {rejections.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            No rejections recorded in this period.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rejections.map((row) => (
              <li key={row.reason} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate">
                    {row.reason === 'Unrecorded'
                      ? 'Not recorded'
                      : REJECTION_REASON_LABEL[row.reason as RejectionReason]}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {row.count} · {Math.round((row.count / total) * 100)}%
                  </span>
                </div>
                {/* A bar rather than a number alone: the shape of the list is
                    the finding, and it reads before any of the labels do. */}
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-foreground/60"
                    style={{ width: `${(row.count / total) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {rejections.some((row) => row.reason === 'Unrecorded') && (
          <p className="text-[12px] text-muted-foreground">
            "Not recorded" is from before a reason was required. It shrinks on its own.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
