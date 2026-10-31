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
import type { Hire } from '../api'

type CancelOnboardingDialogProps = {
  hire: Hire | null
  onOpenChange: (open: boolean) => void
  onConfirm: (hire: Hire) => void
}

/** Same `AlertDialog` shape as `RejectCandidateDialog`. */
export function CancelOnboardingDialog({
  hire,
  onOpenChange,
  onConfirm,
}: CancelOnboardingDialogProps) {
  return (
    <AlertDialog open={hire !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {hire && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel onboarding for {hire.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                Moves this record to Cancelled. There's no undo for this from
                the grid — you'd need to add the hire again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep onboarding</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => onConfirm(hire)}
              >
                Cancel onboarding
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
