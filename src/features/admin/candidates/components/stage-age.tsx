import { useState } from 'react'

import { cn } from '@/lib/utils'
import { formatDuration, stageAgeIsSignal, stageAgeTone } from './stage-age-format'

type StageAgeProps = {
  /** When the candidate entered the stage they are in now. */
  since: string | null
  stage: string
  className?: string
}

/**
 * How long this candidate has sat where they are — the number that answers
 * "who should I pick up next", which the board could not answer at all
 * before stage history existed.
 */
export function StageAge({ since, stage, className }: StageAgeProps) {
  // Read once on mount rather than on every render: `Date.now()` in a render
  // body is impure, and a value that drifts between re-renders would make
  // the same card show different ages for no reason the user did. The grid
  // is refetched often enough that a remount refreshes it.
  const [now] = useState(() => Date.now())

  // Null only for rows that predate stage history. The migration backfilled
  // them, so this is a guard rather than a case anyone should see.
  if (!since) return <span className="text-muted-foreground">—</span>

  const ms = now - new Date(since).getTime()

  return (
    <span
      className={cn('whitespace-nowrap tabular-nums', stageAgeTone(ms, stageAgeIsSignal(stage)), className)}
      title={`In ${stage} since ${new Date(since).toLocaleString()}`}
    >
      {formatDuration(ms)}
    </span>
  )
}
