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
import type { Job } from '../api'

type CloseJobDialogProps = {
  job: Job | null
  onOpenChange: (open: boolean) => void
  onConfirm: (job: Job) => void
}

/**
 * Same `AlertDialog` shape as `RejectCandidateDialog` — closing a req is the
 * one hard-to-undo-feeling action on this grid (it stops taking applicants
 * and there's no "reopen" from this menu).
 */
export function CloseJobDialog({ job, onOpenChange, onConfirm }: CloseJobDialogProps) {
  return (
    <AlertDialog open={job !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {job && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Close {job.title}?</AlertDialogTitle>
              <AlertDialogDescription>
                Stops the requisition from accepting new applicants. There's no
                reopen for this from the grid — you'd need to duplicate it into
                a new req.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => onConfirm(job)}
              >
                Close job
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
