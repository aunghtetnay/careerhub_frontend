import { useState } from 'react'
import { Star, Trash2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import {
  RECOMMENDATIONS,
  SCORECARD_NOTES_MAX,
  useDeleteScorecard,
  useScorecards,
  useSubmitScorecard,
  type Recommendation,
} from '../scorecards-api'

const TONE: Record<Recommendation, string> = {
  'Strong yes': 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  Yes: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200',
  No: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  'Strong no': 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200',
}

function Stars({ value, onChange }: { value: number; onChange?: (next: number) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n} out of 5`}
          className={cn('p-0.5', onChange && 'cursor-pointer')}
        >
          <Star
            className={cn(
              'size-4',
              n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground',
            )}
          />
        </button>
      ))}
    </div>
  )
}

/**
 * Interview feedback. Before this, `scorecardsSubmitted` was a bare counter a
 * recruiter typed into by hand, so "Awaiting feedback" had nothing behind it
 * and the INTERVIEWER role had nothing to do.
 *
 * A second submission by the same person edits their first rather than
 * stacking a contradictory second verdict, so the form below is pre-filled
 * from their existing card when they have one.
 */
export function InterviewScorecards({ interviewId }: { interviewId: string }) {
  const { data: scorecards = [], isLoading } = useScorecards(interviewId)
  const submit = useSubmitScorecard(interviewId)
  const remove = useDeleteScorecard(interviewId)

  const mine = scorecards.find((card) => card.isMine)
  const [rating, setRating] = useState(0)
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [notes, setNotes] = useState('')

  // Pre-fill from an existing verdict once it arrives, so "submit" reads as
  // an edit rather than silently replacing what they wrote.
  //
  // Adjusted during render against the id we last seeded from, not in an
  // effect: an effect that sets state synchronously re-renders the whole
  // subtree a second time for no reason, and React's own guidance is to
  // derive here. Seeding is keyed on the id so a later refetch of the same
  // card never clobbers edits in progress.
  const [seededFrom, setSeededFrom] = useState<string | null>(null)
  if (mine && seededFrom !== mine.id) {
    setSeededFrom(mine.id)
    setRating(mine.rating)
    setRecommendation(mine.recommendation)
    setNotes(mine.notes)
  }

  const trimmed = notes.trim()
  const ready = rating > 0 && recommendation !== null && trimmed !== ''
  const tooLong = trimmed.length > SCORECARD_NOTES_MAX

  const others = scorecards.filter((card) => !card.isMine)

  return (
    <div className="flex flex-col gap-4">
      {isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : others.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {others.map((card) => (
            <li key={card.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium">{card.authorName}</span>
                <span className="flex items-center gap-2">
                  <Stars value={card.rating} />
                  <span
                    className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', TONE[card.recommendation])}
                  >
                    {card.recommendation}
                  </span>
                </span>
              </div>
              <p className="pt-1.5 text-[13px] whitespace-pre-wrap">{card.notes}</p>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-2 rounded-lg border p-3">
        <span className="text-[13px] font-medium">
          {mine ? 'Your scorecard' : 'Add your scorecard'}
        </span>

        <div className="flex flex-wrap items-center gap-3">
          <Stars value={rating} onChange={setRating} />
          <div className="flex flex-wrap gap-1.5">
            {RECOMMENDATIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRecommendation(option)}
                aria-pressed={recommendation === option}
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[12px] font-medium',
                  recommendation === option ? TONE[option] : 'text-muted-foreground',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          id={`scorecard-${interviewId}`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="What did you probe, what did they show, and what would you do?"
          rows={3}
          className="text-[13px]"
          aria-label="Scorecard notes"
        />

        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              'text-[11px]',
              tooLong ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {trimmed.length} / {SCORECARD_NOTES_MAX}
          </span>
          <div className="flex items-center gap-1.5">
            {mine ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-[12px] text-muted-foreground"
                onClick={() => remove.mutate(mine.id)}
                disabled={remove.isPending}
              >
                <Trash2 className="size-3.5" />
                Withdraw
              </Button>
            ) : null}
            <Button
              size="sm"
              className="text-[13px]"
              onClick={() =>
                recommendation && submit.mutate({ rating, recommendation, notes: trimmed })
              }
              disabled={!ready || tooLong || submit.isPending}
            >
              {submit.isPending ? 'Saving…' : mine ? 'Update' : 'Submit'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
