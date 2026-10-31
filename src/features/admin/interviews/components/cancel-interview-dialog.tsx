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
import type { Interview } from '../api'

type CancelInterviewDialogProps = {
  interview: Interview | null
  onOpenChange: (open: boolean) => void
  onConfirm: (interview: Interview) => void
}

/** Same `AlertDialog` shape as `RejectCandidateDialog`. */
export function CancelInterviewDialog({
  interview,
  onOpenChange,
  onConfirm,
}: CancelInterviewDialogProps) {
  return (
    <AlertDialog open={interview !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {interview && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Cancel this interview with {interview.candidateName}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Moves the round to Cancelled. The panel isn't notified — there's
                no messaging system wired up yet. Use Reschedule instead if this
                just needs a new slot.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep interview</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => onConfirm(interview)}
              >
                Cancel interview
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
