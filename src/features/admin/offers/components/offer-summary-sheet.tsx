import { AvatarStack, PersonAvatar, StatusBadge } from '@/components/data-table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import type { Offer } from '../api'
import { STATUS_TONE } from './offer-status-tone'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

type OfferSummarySheetProps = {
  offer: Offer | null
  onOpenChange: (open: boolean) => void
}

/**
 * Read-only, same shape as `CandidateProfileSheet`. Named "summary" rather
 * than an actual rendered letter — there's no letter body/template in this
 * data model, only the fields the grid already tracks.
 */
export function OfferSummarySheet({ offer, onOpenChange }: OfferSummarySheetProps) {
  return (
    <Sheet open={offer !== null} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-md">
        {offer && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3">
                <PersonAvatar name={offer.candidateName} className="size-9 text-[13px]" />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{offer.candidateName}</SheetTitle>
                  <SheetDescription className="truncate">{offer.role}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <dl className="flex flex-col gap-4 overflow-y-auto p-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge label={offer.status} tone={STATUS_TONE[offer.status]} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Department</dt>
                <dd className="text-right font-medium">{offer.department}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Compensation</dt>
                <dd className="text-right font-medium">
                  {moneyFormatter.format(offer.baseSalary)}
                  {offer.equity !== '—' && (
                    <span className="ml-1 text-muted-foreground">
                      + {offer.equity} equity
                    </span>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Approvals</dt>
                <dd className="flex items-center gap-2">
                  <AvatarStack names={offer.approvers} />
                  <span
                    className={cn(
                      'tabular-nums',
                      offer.approvalsReceived === offer.approvers.length
                        ? 'text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {offer.approvalsReceived}/{offer.approvers.length}
                  </span>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Start date</dt>
                <dd className="text-right font-medium">
                  {dateFormatter.format(new Date(offer.startDate))}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Owner</dt>
                <dd className="text-right font-medium">{offer.owner}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Last updated</dt>
                <dd className="text-right font-medium">
                  {dateFormatter.format(new Date(offer.updatedAt))}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Offer id</dt>
                <dd className="text-right font-medium text-muted-foreground">{offer.id}</dd>
              </div>
            </dl>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
