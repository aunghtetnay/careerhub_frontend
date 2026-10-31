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
/** Only what the dialog says out loud, so it can be used from the offers
 * list and from an application page, which know the job by different
 * routes. */
export type RespondOfferTarget = {
  id: string
  startDate: string
  jobTitle: string
  companyName: string
}

type RespondOfferDialogProps = {
  offer: RespondOfferTarget | null
  intent: 'Accepted' | 'Declined'
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/**
 * Accepting a job was a single click.
 *
 * Every consequential action on the employer side of this product asks
 * first — rejecting a candidate, archiving a job, ending a membership — and
 * the one decision that actually changes someone's life did not. Declining
 * is worse still: it cannot be taken back, and the button sat next to
 * Accept.
 */
export function RespondOfferDialog({
  offer,
  intent,
  pending,
  onOpenChange,
  onConfirm,
}: RespondOfferDialogProps) {
  const accepting = intent === 'Accepted'

  return (
    <AlertDialog open={offer !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {offer && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {accepting ? 'Accept this offer?' : 'Decline this offer?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {offer.jobTitle} at {offer.companyName}
                <span className="block pt-2">
                  {accepting
                    ? `You are accepting the role starting ${new Date(offer.startDate).toLocaleDateString()}. The hiring team will be told straight away and will follow up about your start.`
                    : 'The hiring team will be told, and this offer closes. You cannot undo this.'}
                </span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Go back</AlertDialogCancel>
              <AlertDialogAction
                variant={accepting ? 'default' : 'destructive'}
                disabled={pending}
                onClick={onConfirm}
              >
                {pending ? 'Sending…' : accepting ? 'Accept offer' : 'Decline offer'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
