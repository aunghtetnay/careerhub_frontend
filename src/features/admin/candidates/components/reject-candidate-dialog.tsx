import { useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  REJECTION_REASONS,
  REJECTION_REASON_LABEL,
  type Candidate,
  type RejectionReason,
} from '../api'

type RejectCandidateDialogProps = {
  candidate: Candidate | null
  onOpenChange: (open: boolean) => void
  onConfirm: (candidate: Candidate, reason: RejectionReason, note: string) => void
}

/**
 * The one genuinely destructive-feeling action on this grid — Add and
 * Advance are additive, but Reject moves a live application to a terminal
 * stage with nothing in the UI to undo it.
 *
 * A reason is now required. It used to be a bare confirm that stored
 * nothing, which left "why do we lose people at Screening" unanswerable and
 * made rejected candidates impossible to re-engage later. The structured
 * reason is what makes it countable; the note beside it carries the detail
 * no fixed list would ever cover.
 */
export function RejectCandidateDialog({
  candidate,
  onOpenChange,
  onConfirm,
}: RejectCandidateDialogProps) {
  const [reason, setReason] = useState<RejectionReason | ''>('')
  const [note, setNote] = useState('')

  // Reset per candidate, or the previous rejection's reason would be
  // pre-filled on the next one — the quickest way to end up with a pipeline
  // full of reasons nobody actually chose. Adjusted during render rather
  // than in an effect: React re-runs this render before committing, so the
  // dialog never paints with the last candidate's answer.
  const [shownFor, setShownFor] = useState(candidate?.id ?? null)
  if ((candidate?.id ?? null) !== shownFor) {
    setShownFor(candidate?.id ?? null)
    setReason('')
    setNote('')
  }

  return (
    <AlertDialog open={candidate !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {candidate && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Reject {candidate.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                {candidate.stage === 'Hired' ? (
                  // The same reasoning as the move-out-of-Hired confirm:
                  // rejecting someone already recorded as hired is a
                  // different act from rejecting an applicant, and the
                  // dialog should not look identical for both.
                  <>
                    <span className="font-medium text-foreground">
                      {candidate.name} is already recorded as hired.
                    </span>{' '}
                    Rejecting them moves them out of Hired. It does not undo an onboarding
                    record or tell them anything — do that separately if it has already
                    started.
                  </>
                ) : (
                  <>
                    Moves this application to Rejected and records why. There's no undo for
                    this from the grid — you'd need to move them back to an earlier stage.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reject-reason" className="text-[13px]">
                  Reason
                </Label>
                <select
                  id="reject-reason"
                  className="h-9 rounded-md border bg-transparent px-3 text-[13px] shadow-xs"
                  value={reason}
                  onChange={(event) => setReason(event.target.value as RejectionReason)}
                >
                  <option value="">Choose a reason…</option>
                  {REJECTION_REASONS.map((value) => (
                    <option key={value} value={value}>
                      {REJECTION_REASON_LABEL[value]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reject-note" className="text-[13px]">
                  Note <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="reject-note"
                  rows={3}
                  className="text-[13px]"
                  placeholder="Anything worth knowing if they apply again."
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={reason === ''}
                onClick={() => reason !== '' && onConfirm(candidate, reason, note)}
              >
                Reject application
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
