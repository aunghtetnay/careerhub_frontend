import { useState } from 'react'
import { StatusBadge } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatOfferPay } from './components/format'
import { OFFER_STATUS_TONE } from './components/stage-tone'
import { useMyOffers, useRespondToOffer, type MyOffer } from './data/api'
import { RespondOfferDialog } from './components/respond-offer-dialog'

/**
 * Real offers from `/portal/offers` — only ever `Sent` or already resolved
 * (`Accepted`/`Declined`/`Expired`/`Withdrawn`); `Draft`/`Pending approval`
 * offers are internal HR states `PortalService` never returns here. Accept/
 * Decline call `PATCH /portal/offers/:id/respond`, a real write.
 *
 * No expiry date shown — the real `Offer` model has no `expiresOn`/deadline
 * field, unlike the old mock.
 */
export function SeekerOffersPage() {
  const { data: offers = [], isLoading } = useMyOffers()
  const respondToOffer = useRespondToOffer()
  const [responding, setResponding] = useState<{
    offer: MyOffer
    intent: 'Accepted' | 'Declined'
  } | null>(null)

  return (
    <>
      <PageHeader
        title="Offers"
        description="Offer letters to review, accept, or decline."
      />

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : offers.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">
          No offers yet — they'll show up here as soon as one comes in.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {offers.map((offer) => (
            <SectionCard
              key={offer.id}
              title={`${offer.job.title} at ${offer.job.companyName}`}
              description={`${formatOfferPay(offer.baseSalary, offer.currency)} base · ${offer.equity} equity`}
              action={<StatusBadge label={offer.status} tone={OFFER_STATUS_TONE[offer.status]} />}
              footer={
                offer.status === 'Sent' ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-[13px]"
                      disabled={respondToOffer.isPending}
                      onClick={() => setResponding({ offer, intent: 'Declined' })}
                    >
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      className="text-[13px]"
                      disabled={respondToOffer.isPending}
                      onClick={() => setResponding({ offer, intent: 'Accepted' })}
                    >
                      Accept offer
                    </Button>
                  </>
                ) : undefined
              }
            >
              <dl className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Start date</dt>
                  <dd className="pt-0.5 font-medium">{formatDate(offer.startDate)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Location</dt>
                  <dd className="pt-0.5 font-medium">{offer.job.location}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Employment type</dt>
                  <dd className="pt-0.5 font-medium">{offer.job.employmentType}</dd>
                </div>
                {/* The deadline, stated plainly. An offer with no visible
                    closing date reads as open forever, which is how one
                    gets missed. */}
                {offer.status === 'Sent' && offer.expiresAt && (
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Respond by</dt>
                    <dd className="pt-0.5 font-medium">
                      <Deadline expiresAt={offer.expiresAt} />
                    </dd>
                  </div>
                )}
              </dl>
            </SectionCard>
          ))}
        </div>
      )}
      <RespondOfferDialog
        offer={
          responding
            ? {
                id: responding.offer.id,
                startDate: responding.offer.startDate,
                jobTitle: responding.offer.job.title,
                companyName: responding.offer.job.companyName,
              }
            : null
        }
        intent={responding?.intent ?? 'Accepted'}
        pending={respondToOffer.isPending}
        onOpenChange={(open) => {
          if (!open) setResponding(null)
        }}
        onConfirm={() => {
          if (!responding) return
          respondToOffer.mutate({ id: responding.offer.id, status: responding.intent })
          setResponding(null)
        }}
      />
    </>
  )
}

/**
 * The closing date, and how close it is. The relative part is what people
 * actually act on — "closes in 2 days" moves someone, a date in March does
 * not.
 */
function Deadline({ expiresAt }: { expiresAt: string }) {
  // Read once on mount, as everywhere else: `Date.now()` in a render body
  // is impure, and a countdown that shifts between re-renders is worse
  // than one that is a few minutes stale.
  const [now] = useState(() => Date.now())
  const days = Math.ceil((new Date(expiresAt).getTime() - now) / 86_400_000)
  const soon = days <= 2
  return (
    <span className={soon ? 'text-amber-700 dark:text-amber-400' : undefined}>
      {formatDate(expiresAt)}
      {days >= 0 && (
        <span className="block text-[11px] font-normal">
          {days === 0 ? 'Closes today' : days === 1 ? 'Closes tomorrow' : `in ${days} days`}
        </span>
      )}
    </span>
  )
}
