import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { EntityLogo, StatusBadge } from '@/components/data-table'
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
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { SectionCard } from '@/components/section-card'
import { formatDate, formatOfferPay, timeRange } from './components/format'
import { APPLICATION_STAGE_TONE } from './components/stage-tone'
import { useMyApplication, useRespondToOffer, useWithdrawApplication } from './data/api'
import { RespondOfferDialog } from './components/respond-offer-dialog'

/**
 * A single application's status and history.
 *
 * This used to say a timeline was impossible, because the `Candidate` row
 * carried only the current stage. `CandidateStageEvent` now records every
 * move, and `GET /portal/applications/:id` returns the candidate's own view
 * of it — **stage and date only**. The rejection reason, the internal note
 * and the recruiter's name are deliberately not sent here.
 */
export function SeekerApplicationDetailPage() {
  const { applicationId } = useParams<{ applicationId: string }>()
  const { data: application, isLoading, isError } = useMyApplication(applicationId ?? '')
  const withdraw = useWithdrawApplication()
  const respondToOffer = useRespondToOffer()
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [responding, setResponding] = useState<'Accepted' | 'Declined' | null>(null)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    )
  }

  if (isError || !application) {
    return (
      <>
        <PageHeader title="Application not found" />
        <Button asChild variant="outline" size="sm" className="text-[13px]">
          <Link to="/portal/applications">
            <ArrowLeft />
            Back to applications
          </Link>
        </Button>
      </>
    )
  }

  const { job } = application
  // The live one. `getApplication` only ever returns offers the candidate
  // is allowed to see, newest first.
  const offer = application.offers[0] ?? null
  // Nothing to withdraw from once it is over either way.
  const canWithdraw =
    !application.withdrawnAt &&
    application.stage !== 'Rejected' &&
    application.stage !== 'Hired'

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-[13px]">
        <Link to="/portal/applications">
          <ArrowLeft />
          Back to applications
        </Link>
      </Button>

      <div className="flex items-start justify-between gap-3 pt-3 pb-5">
        <div className="flex items-start gap-3">
          <EntityLogo name={job.companyName} className="size-11 rounded-xl text-sm" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{job.title}</h1>
            <p className="pt-0.5 text-[13px] text-muted-foreground">
              {job.companyName} · {job.location}
            </p>
          </div>
        </div>
        {/* "Withdrawn" and "Rejected" are the same stage underneath, and
            telling someone they were turned down when they pulled out is
            the kind of small wrongness people remember. */}
        {application.withdrawnAt ? (
          <StatusBadge label="Withdrawn" tone="neutral" />
        ) : (
          <StatusBadge label={application.stage} tone={APPLICATION_STAGE_TONE[application.stage]} />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Status">
            <dl className="flex flex-col gap-3 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Current stage</dt>
                <dd className="font-medium">{application.stage}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Applied</dt>
                <dd>{formatDate(application.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Last updated</dt>
                <dd>{formatDate(application.lastActivity)}</dd>
              </div>
            </dl>

            {application.timeline.length > 0 && (
              <ol className="mt-4 flex flex-col border-t pt-4">
                {application.timeline.map((entry, index) => (
                  <li key={entry.id} className="relative flex gap-3 pb-3 last:pb-0">
                    {index < application.timeline.length - 1 && (
                      <span
                        aria-hidden
                        className="absolute top-3.5 bottom-0 left-[3.5px] w-px bg-border"
                      />
                    )}
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        index === application.timeline.length - 1
                          ? 'bg-foreground'
                          : 'bg-muted-foreground/40'
                      }`}
                    />
                    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                      <span className="text-[13px] font-medium">
                        {application.withdrawnAt && index === application.timeline.length - 1
                          ? 'Withdrawn'
                          : entry.toStage}
                      </span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">
                        {formatDate(entry.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            {canWithdraw && (
              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4">
                <p className="text-[12px] text-muted-foreground">
                  Changed your mind? Withdrawing tells the team you are no longer interested.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 text-[13px]"
                  disabled={withdraw.isPending}
                  onClick={() => setConfirmWithdraw(true)}
                >
                  {withdraw.isPending ? 'Withdrawing…' : 'Withdraw'}
                </Button>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="flex flex-col gap-4">
          {application.interviews.length > 0 && (
            <SectionCard title="Interviews">
              <ul className="flex flex-col gap-3">
                {application.interviews.map((interview) => (
                  <li key={interview.id} className="text-[13px]">
                    <p className="font-medium">{interview.type}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {interview.status === 'Scheduled'
                        ? `${formatDate(interview.scheduledAt)} · ${timeRange(interview.scheduledAt, interview.durationMins)}`
                        : interview.status}
                    </p>
                  </li>
                ))}
              </ul>
              <Link
                to="/portal/interviews"
                className="mt-3 inline-block text-[13px] font-medium underline underline-offset-4"
              >
                Manage interviews
              </Link>
            </SectionCard>
          )}

          {/* The offer is answered here, not behind a link to another
              screen. This page is where a candidate at the offer stage
              actually is, and sending them elsewhere to find the one
              button that matters is how an offer goes unanswered. */}
          {offer ? (
            <SectionCard title="Your offer">
              <dl className="flex flex-col gap-2 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Base salary</dt>
                  <dd className="font-medium">
                    {formatOfferPay(offer.baseSalary, offer.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Equity</dt>
                  <dd className="font-medium">{offer.equity}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Start date</dt>
                  <dd className="font-medium">{formatDate(offer.startDate)}</dd>
                </div>
                {offer.status === 'Sent' && offer.expiresAt && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Respond by</dt>
                    <dd className="font-medium">{formatDate(offer.expiresAt)}</dd>
                  </div>
                )}
              </dl>

              {offer.status === 'Sent' ? (
                <div className="flex items-center gap-2 pt-4">
                  <Button
                    size="sm"
                    className="text-[13px]"
                    disabled={respondToOffer.isPending}
                    onClick={() => setResponding('Accepted')}
                  >
                    Accept offer
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[13px]"
                    disabled={respondToOffer.isPending}
                    onClick={() => setResponding('Declined')}
                  >
                    Decline
                  </Button>
                </div>
              ) : (
                <p className="pt-3 text-[12px] text-muted-foreground">
                  You {offer.status === 'Accepted' ? 'accepted' : 'declined'} this offer.
                </p>
              )}
            </SectionCard>
          ) : (
            // The stage says Offer and no offer has arrived. Saying so is
            // better than an empty column, which reads as something broken.
            application.stage === 'Offer' && (
              <SectionCard title="Your offer">
                <p className="text-[13px] text-muted-foreground">
                  {job.companyName} has moved you to the offer stage. The details are not
                  with you yet — they will arrive here, and by email, as soon as the team
                  sends them.
                </p>
              </SectionCard>
            )
          )}
        </div>
      </div>

      <RespondOfferDialog
        offer={
          responding && offer
            ? {
                id: offer.id,
                startDate: offer.startDate,
                jobTitle: job.title,
                companyName: job.companyName,
              }
            : null
        }
        intent={responding ?? 'Accepted'}
        pending={respondToOffer.isPending}
        onOpenChange={(open) => {
          if (!open) setResponding(null)
        }}
        onConfirm={() => {
          if (!offer || !responding) return
          respondToOffer.mutate({ id: offer.id, status: responding })
          setResponding(null)
        }}
      />

      <AlertDialog open={confirmWithdraw} onOpenChange={setConfirmWithdraw}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw from {job.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              The hiring team will see that you are no longer interested. This cannot be
              undone — you would have to apply again, if the role is still open.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my application</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (applicationId) withdraw.mutate(applicationId)
                setConfirmWithdraw(false)
              }}
            >
              Withdraw
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </>
  )
}
