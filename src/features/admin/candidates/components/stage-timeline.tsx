import { Skeleton } from '@/components/ui/skeleton'
import { REJECTION_REASON_LABEL, useStageHistory } from '../api'
import { formatDuration } from './stage-age-format'

function when(iso: string): string {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleString()
}

/**
 * Every stage this candidate has been through, oldest first, with how long
 * each one took and who moved them.
 *
 * Before stage history existed the drawer could only say where someone is
 * now, which left the two questions a recruiter actually opens it with —
 * how long has this been sitting, and why did it stall — unanswerable.
 */
export function StageTimeline({ candidateId }: { candidateId: string }) {
  const { data: history = [], isLoading } = useStageHistory(candidateId)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-10 w-full rounded-md" />
      </div>
    )
  }

  if (history.length === 0) {
    return <p className="text-[13px] text-muted-foreground">No stage changes recorded yet.</p>
  }

  return (
    <ol className="flex flex-col">
      {history.map((entry, index) => (
        <li key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
          {/* The rail, drawn per row and stopped on the last one so it does
              not dangle past the final marker. */}
          {index < history.length - 1 && (
            <span aria-hidden className="absolute top-4 bottom-0 left-[3.5px] w-px bg-border" />
          )}
          <span
            aria-hidden
            className={`mt-1.5 size-2 shrink-0 rounded-full ${
              entry.current ? 'bg-foreground' : 'bg-muted-foreground/40'
            }`}
          />

          <div className="min-w-0 flex-1">
            <p className="text-[13px]">
              <span className="font-medium">{entry.toStage}</span>
              <span className="text-muted-foreground">
                {entry.fromStage ? ` · from ${entry.fromStage}` : ' · applied'}
              </span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              {when(entry.createdAt)} · {entry.authorName} ·{' '}
              {entry.current ? `${formatDuration(entry.durationMs)} so far` : formatDuration(entry.durationMs)}
            </p>
            {entry.reason && (
              <p className="pt-1 text-[12px]">
                <span className="font-medium">{REJECTION_REASON_LABEL[entry.reason]}</span>
                {entry.note && <span className="text-muted-foreground"> — {entry.note}</span>}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
