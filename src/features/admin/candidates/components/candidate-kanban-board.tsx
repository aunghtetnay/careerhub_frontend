import { useState } from 'react'
import { Clock, MoreHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { PersonAvatar, StatusBadge, TagPill } from '@/components/data-table'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { nextStage, type Candidate, type PipelineStage } from '../api'
import { orderedStageKeys, stageLabel, usePipelineStageConfig } from '../pipeline-stage-config-api'
import type { CandidateColumnActions } from './candidate-columns'
import { Rating } from './rating'
import { STAGE_TONE } from './stage-tone'
import { StageAge } from './stage-age'

type CandidateKanbanBoardProps = CandidateColumnActions & {
  candidates: Candidate[]
  /** Move a candidate to any stage — backwards and skipping included. Absent
   * for a read-only role, which is also what hides the drag affordance. */
  onMoveToStage?: (candidate: Candidate, stage: PipelineStage) => void
}

/**
 * Column view of the pipeline, sharing the grid's data and row-action
 * handlers.
 *
 * Movement is deliberately unconstrained: drag a card to any column, or use
 * "Move to" on its menu. Real screening goes backwards (a technical screen
 * that raises doubts sends someone back to Screening) and skips (a strong
 * referral goes straight to Interview) constantly, and the old one-step-
 * forward `Advance stage` could express neither — it is still there, since
 * one click is the common case, but it is no longer the only path. The API
 * always allowed any stage; this was an FE-only restriction.
 *
 * Column order/labels follow this company's `PipelineStageConfig` (Settings →
 * Pipeline stages), falling back to the canonical order/names while that
 * hasn't loaded — `Rejected` (a branch off the happy path, not its final
 * rung) still gets its own column rather than being hidden, in either case.
 */
export function CandidateKanbanBoard({
  candidates,
  onViewProfile,
  onAdvanceStage,
  onScheduleInterview,
  onReject,
  onMoveToStage,
}: CandidateKanbanBoardProps) {
  const { companyId } = useCurrentCompany()
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  const stages = orderedStageKeys(stageConfig)

  // HTML5 drag-and-drop rather than a library: one card, one drop target, no
  // reordering within a column — a dependency would buy nothing here.
  const [dragging, setDragging] = useState<Candidate | null>(null)
  const [over, setOver] = useState<PipelineStage | null>(null)

  function drop(stage: PipelineStage) {
    if (dragging && dragging.stage !== stage) onMoveToStage?.(dragging, stage)
    setDragging(null)
    setOver(null)
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {stages.map((stage) => {
        const stageCandidates = candidates.filter((c) => c.stage === stage)
        const isTarget = over === stage && dragging?.stage !== stage
        return (
          <div
            key={stage}
            onDragOver={(event) => {
              if (!dragging || !onMoveToStage) return
              // Without this the browser refuses the drop outright.
              event.preventDefault()
              setOver(stage)
            }}
            onDragLeave={() => setOver((current) => (current === stage ? null : current))}
            onDrop={(event) => {
              event.preventDefault()
              drop(stage)
            }}
            className={cn(
              'flex w-72 shrink-0 flex-col gap-2 rounded-lg border bg-muted/30 p-2 transition-colors',
              isTarget && 'border-primary bg-primary/5',
            )}
          >
            <div className="flex items-center justify-between px-1 py-1">
              <StatusBadge label={stageLabel(stageConfig, stage)} tone={STAGE_TONE[stage]} />
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {stageCandidates.length}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {stageCandidates.length === 0 ? (
                <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                  No candidates
                </p>
              ) : (
                stageCandidates.map((candidate) => (
                  <KanbanCard
                    key={candidate.id}
                    candidate={candidate}
                    stages={stages}
                    stageConfig={stageConfig}
                    dragging={dragging?.id === candidate.id}
                    onDragStart={() => setDragging(candidate)}
                    onDragEnd={() => {
                      setDragging(null)
                      setOver(null)
                    }}
                    onViewProfile={onViewProfile}
                    onAdvanceStage={onAdvanceStage}
                    onScheduleInterview={onScheduleInterview}
                    onReject={onReject}
                    onMoveToStage={onMoveToStage}
                  />
                ))
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function KanbanCard({
  candidate,
  stages,
  stageConfig,
  dragging,
  onDragStart,
  onDragEnd,
  onViewProfile,
  onAdvanceStage,
  onScheduleInterview,
  onReject,
  onMoveToStage,
}: CandidateColumnActions & {
  candidate: Candidate
  stages: PipelineStage[]
  stageConfig: Parameters<typeof stageLabel>[0]
  dragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onMoveToStage?: (candidate: Candidate, stage: PipelineStage) => void
}) {
  const canAdvance = nextStage(candidate.stage) !== null
  const isTerminal = candidate.stage === 'Hired' || candidate.stage === 'Rejected'

  return (
    <div
      draggable={!!onMoveToStage}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        'flex flex-col gap-2 rounded-md border bg-card p-2.5 text-[13px] shadow-sm',
        onMoveToStage && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PersonAvatar name={candidate.name} className="size-6 text-[10px]" />
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{candidate.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {candidate.role}
            </p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6 shrink-0"
              aria-label={`Actions for ${candidate.name}`}
            >
              <MoreHorizontal className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="text-[13px]"
              onSelect={() => onViewProfile(candidate)}
            >
              View profile
            </DropdownMenuItem>
            {onAdvanceStage && (
              <DropdownMenuItem
                className="text-[13px]"
                disabled={!canAdvance}
                onSelect={() => onAdvanceStage(candidate)}
              >
                {/* Names its destination. "Advance stage" never said where,
                    so the one action on the menu was also the least legible. */}
                {canAdvance ? `Move to ${nextStage(candidate.stage)}` : 'Advance stage'}
              </DropdownMenuItem>
            )}
            {onMoveToStage && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
                  Move to
                </DropdownMenuLabel>
                {stages
                  .filter((stage) => stage !== candidate.stage)
                  .map((stage) => (
                    <DropdownMenuItem
                      key={stage}
                      className="text-[13px]"
                      onSelect={() => onMoveToStage(candidate, stage)}
                    >
                      {stageLabel(stageConfig, stage)}
                    </DropdownMenuItem>
                  ))}
                <DropdownMenuSeparator />
              </>
            )}
            {onScheduleInterview && (
              <DropdownMenuItem
                className="text-[13px]"
                disabled={isTerminal}
                onSelect={() => onScheduleInterview(candidate)}
              >
                Schedule interview
              </DropdownMenuItem>
            )}
            {onReject && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  className="text-[13px]"
                  disabled={candidate.stage === 'Rejected'}
                  onSelect={() => onReject(candidate)}
                >
                  Reject
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Rating value={candidate.rating} />
        <TagPill label={candidate.source} />
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate">{candidate.owner}</span>
        {/* How long they have sat in this column, not when the row last
            changed — on a board, "stuck for 12 days" is the whole point. */}
        <span className="flex shrink-0 items-center gap-1">
          <Clock className="size-3" />
          <StageAge since={candidate.stageSince} stage={candidate.stage} />
        </span>
      </div>
    </div>
  )
}
