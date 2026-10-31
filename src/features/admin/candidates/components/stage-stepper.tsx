import { Check, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import type { PipelineStage } from '../api'
import { orderedStageKeys, stageLabel, usePipelineStageConfig } from '../pipeline-stage-config-api'

/** `Rejected` is a branch off the path, not its last rung, so it never sits on
 * the rail — a rejected candidate gets its own treatment below instead. */
const isOnPath = (stage: PipelineStage) => stage !== 'Rejected'

type StageStepperProps = {
  current: PipelineStage
  /** Omitted → read-only. Present → every step is a button, including ones
   * behind the current position: real screening goes backwards. */
  onMove?: (stage: PipelineStage) => void
  /** `full` names every stage (the drawer). `compact` is the bare rail for a
   * grid row, where a label per step would not fit. */
  size?: 'full' | 'compact'
  className?: string
}

/**
 * Where this candidate is on the path, and how much of it is left.
 *
 * The grid and the drawer previously showed a single stage badge, which says
 * where someone is but not where they came from, how far is left, or what the
 * next step would be — and `Advance stage` on a menu never named its
 * destination, so the one action available was also the least legible. The
 * rail answers all of that at a glance and, when `onMove` is given, is itself
 * the control: click the stage you want.
 */
export function StageStepper({ current, onMove, size = 'full', className }: StageStepperProps) {
  const { companyId } = useCurrentCompany()
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  const path = orderedStageKeys(stageConfig).filter(isOnPath)

  const rejected = current === 'Rejected'
  // A rejected candidate has no position on the path, so nothing is "done".
  const currentIndex = rejected ? -1 : path.indexOf(current)

  if (size === 'compact') {
    return (
      <div className={cn('flex items-center gap-1', className)} aria-label={`Stage: ${current}`}>
        {rejected ? (
          <span className="flex items-center gap-1 text-[11px] font-medium text-destructive">
            <X className="size-3" />
            {stageLabel(stageConfig, 'Rejected')}
          </span>
        ) : (
          <>
            <span className="flex items-center gap-0.5" aria-hidden>
              {path.map((stage, index) => (
                <span
                  key={stage}
                  className={cn(
                    'h-1.5 w-4 rounded-full',
                    index < currentIndex && 'bg-primary/40',
                    index === currentIndex && 'bg-primary',
                    index > currentIndex && 'bg-muted',
                  )}
                />
              ))}
            </span>
            <span className="truncate text-[11px] text-muted-foreground">
              {stageLabel(stageConfig, current)}
            </span>
          </>
        )}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <ol className="flex items-start">
        {path.map((stage, index) => {
          const done = index < currentIndex
          const here = index === currentIndex
          const Step = onMove ? 'button' : 'div'

          return (
            <li key={stage} className="flex min-w-0 flex-1 flex-col items-center">
              <div className="flex w-full items-center">
                {/* Connector before — hidden on the first step so the rail
                    starts at the dot rather than off the edge. */}
                <span
                  aria-hidden
                  className={cn(
                    'h-0.5 flex-1',
                    index === 0 && 'invisible',
                    index <= currentIndex ? 'bg-primary/40' : 'bg-muted',
                  )}
                />
                <Step
                  {...(onMove
                    ? {
                        type: 'button' as const,
                        onClick: () => onMove(stage),
                        'aria-current': here ? ('step' as const) : undefined,
                        title: `Move to ${stageLabel(stageConfig, stage)}`,
                      }
                    : {})}
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors',
                    done && 'border-primary/40 bg-primary/15 text-primary',
                    here && 'border-primary bg-primary text-primary-foreground',
                    !done && !here && 'border-muted bg-background text-muted-foreground',
                    onMove && 'cursor-pointer hover:border-primary',
                  )}
                >
                  {done ? <Check className="size-3" /> : index + 1}
                </Step>
                <span
                  aria-hidden
                  className={cn(
                    'h-0.5 flex-1',
                    index === path.length - 1 && 'invisible',
                    index < currentIndex ? 'bg-primary/40' : 'bg-muted',
                  )}
                />
              </div>
              <span
                className={cn(
                  'pt-1 text-center text-[11px] leading-tight',
                  here ? 'font-medium text-foreground' : 'text-muted-foreground',
                )}
              >
                {stageLabel(stageConfig, stage)}
              </span>
            </li>
          )
        })}
      </ol>

      {rejected ? (
        <p className="flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1.5 text-[12px] font-medium text-destructive">
          <X className="size-3.5 shrink-0" />
          {stageLabel(stageConfig, 'Rejected')} — not on the active path
          {onMove ? (
            <button
              type="button"
              onClick={() => onMove(path[0])}
              className="ml-auto underline underline-offset-2"
            >
              Reopen at {stageLabel(stageConfig, path[0])}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
