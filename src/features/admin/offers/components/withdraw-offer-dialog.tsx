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
import type { Offer } from '../api'

type WithdrawOfferDialogProps = {
  offer: Offer | null
  onOpenChange: (open: boolean) => void
  onConfirm: (offer: Offer) => void
}

/** Same `AlertDialog` shape as `RejectCandidateDialog`. */
export function WithdrawOfferDialog({
  offer,
  onOpenChange,
  onConfirm,
}: WithdrawOfferDialogProps) {
  return (
    <AlertDialog open={offer !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {offer && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Withdraw the offer to {offer.candidateName}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Moves this offer to Withdrawn. There's no undo for this from
                the grid — you'd need to create a new offer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => onConfirm(offer)}
              >
                Withdraw offer
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
