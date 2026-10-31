import { useState } from 'react'
import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react'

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
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/data-table'
import { ApiError } from '@/lib/api-client'
import type { CompanyPlan } from '@/features/admin/companies/api'
import {
  useMembership,
  useMembershipPlans,
  useRequestMembership,
  type Membership,
  type MembershipPlan,
} from './api'
import { PlanCard } from './components/plan-card'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const formatDate = (iso: string | null) => (iso ? dateFormatter.format(new Date(iso)) : '—')

/**
 * Settings → Membership.
 *
 * Four states, four screens. The one that matters most is the difference
 * between `NEVER_MEMBER` and `EXPIRED`: both mean no access, but a company
 * that has paid before should not be pitched to as though it never has.
 */
export function MembershipSection() {
  const { data: membership, isLoading } = useMembership()
  const { data: plans = [] } = useMembershipPlans()

  if (isLoading || !membership) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (membership.status === 'ACTIVE') return <ActiveMembership membership={membership} plans={plans} />
  if (membership.status === 'PENDING') return <PendingMembership membership={membership} plans={plans} />
  return <ChoosePlan membership={membership} plans={plans} />
}

function planName(plans: MembershipPlan[], id: CompanyPlan | null): string {
  if (!id) return '—'
  // Falls back to the raw id rather than rendering nothing: a plan can be
  // withdrawn from sale while a company is still on it.
  return plans.find((plan) => plan.id === id)?.name ?? id
}

function ActiveMembership({
  membership,
  plans,
}: {
  membership: Membership
  plans: MembershipPlan[]
}) {
  return (
    <SectionCard
      title="Current membership"
      description="Your Career Hub membership and the plan it is on."
    >
      <dl className="flex flex-col gap-3 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Plan</dt>
          <dd className="font-medium">{planName(plans, membership.activePlan)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <StatusBadge label="Active" tone="success" />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Activated</dt>
          <dd className="font-medium">{formatDate(membership.activatedAt)}</dd>
        </div>
        {/* Only when there is one — "Expires: —" on an open-ended membership
            reads as a missing value rather than as "it does not expire". */}
        {membership.expiresAt && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Expires</dt>
            <dd className="font-medium">{formatDate(membership.expiresAt)}</dd>
          </div>
        )}
      </dl>

      <p className="pt-3 text-[12px] text-muted-foreground">
        To change plan, contact the Career Hub team.
      </p>
    </SectionCard>
  )
}

function PendingMembership({
  membership,
  plans,
}: {
  membership: Membership
  plans: MembershipPlan[]
}) {
  return (
    <SectionCard title="Membership request pending">
      <div className="flex items-start gap-3">
        <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-[13px]">
            Your membership request is being reviewed. You will get an update soon.
          </p>

          <dl className="flex flex-col gap-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Requested plan</dt>
              <dd className="font-medium">{planName(plans, membership.requestedPlan)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <StatusBadge label="Pending" tone="warning" />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Requested on</dt>
              <dd className="font-medium">{formatDate(membership.requestedAt)}</dd>
            </div>
          </dl>

          {/* Said plainly, because the gap between requesting and being
              activated is where people assume something has gone wrong. */}
          <p className="text-[12px] text-muted-foreground">
            Recruiting features stay locked until the team activates your membership. There is
            nothing else for you to do.
          </p>
        </div>
      </div>
    </SectionCard>
  )
}

function ChoosePlan({
  membership,
  plans,
}: {
  membership: Membership
  plans: MembershipPlan[]
}) {
  const [selected, setSelected] = useState<CompanyPlan | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestMembership = useRequestMembership()

  // The whole reason `EXPIRED` is its own state rather than a flag on
  // "not active".
  const expired = membership.status === 'EXPIRED'
  const chosen = plans.find((plan) => plan.id === selected) ?? null

  function confirm() {
    if (!chosen) return
    setError(null)
    requestMembership.mutate(chosen.id, {
      onSuccess: () => setConfirming(false),
      onError: (caught) => {
        setConfirming(false)
        // A 409 means another tab, or an earlier click, already got there.
        // That is not a failure from the user's point of view, and the
        // refetch will swap this screen for the pending one.
        setError(
          caught instanceof ApiError && caught.status === 409
            ? caught.message
            : "Couldn't submit your request. Try again.",
        )
      },
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title={expired ? 'Your membership has expired' : 'Choose your membership plan'}
      >
        <div className="flex items-start gap-3">
          {expired && <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-red-600" />}
          <div className="flex min-w-0 flex-col gap-3">
            <p className="text-[13px]">
              {expired
                ? 'Your previous Career Hub membership has expired. Select a plan to regain access to the recruiting platform.'
                : 'Select a membership plan to activate the Career Hub recruiting platform for your team.'}
            </p>

            {expired && (
              <dl className="flex flex-col gap-2 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Previous plan</dt>
                  <dd className="font-medium">{planName(plans, membership.requestedPlan)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Expired on</dt>
                  <dd className="font-medium">{formatDate(membership.expiresAt)}</dd>
                </div>
              </dl>
            )}

            <p className="text-[12px] text-muted-foreground">
              Selecting a plan sends a request to the Career Hub team. Your membership is not
              active until they confirm it.
            </p>
          </div>
        </div>
      </SectionCard>

      <div className="grid gap-3 lg:grid-cols-3">
        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            selected={selected === plan.id}
            onSelect={() => setSelected(plan.id)}
          />
        ))}
      </div>

      {error && <p className="text-[13px] text-destructive">{error}</p>}

      <div className="flex items-center justify-end gap-3">
        <Button
          size="sm"
          className="text-[13px]"
          disabled={!chosen || requestMembership.isPending}
          onClick={() => setConfirming(true)}
        >
          {requestMembership.isPending ? 'Submitting…' : 'Continue'}
        </Button>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm membership request</AlertDialogTitle>
            <AlertDialogDescription>
              You selected <span className="font-medium text-foreground">{chosen?.name}</span>.
              This sends a request to the Career Hub team — your membership will not be active
              until they confirm it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {/* Disabled while in flight. The API refuses a duplicate
                regardless, but there is no reason to send one. */}
            <AlertDialogAction disabled={requestMembership.isPending} onClick={confirm}>
              Confirm request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/**
 * Shown in place of Team and Pipeline stages when membership is not live.
 * The modules stay implemented and routed; only access is withheld.
 *
 * `membership` is optional so that a failed load still shows the lock
 * rather than falling through to the real section, which would mount, fire
 * its own calls and collect a row of 403s.
 */
export function MembershipLocked({ membership }: { membership?: Membership }) {
  const pending = membership?.status === 'PENDING'
  return (
    <SectionCard title="Membership required">
      <div className="flex items-start gap-3">
        {pending ? (
          <Clock aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-600" />
        ) : (
          <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        )}
        <div className="flex flex-col gap-1">
          <p className="text-[13px]">
            {pending
              ? 'This section unlocks once your membership request has been approved.'
              : 'This section is part of the Career Hub recruiting platform and needs an active membership.'}
          </p>
          <p className="text-[12px] text-muted-foreground">
            {pending
              ? 'Your request is already with the team — there is nothing else to do.'
              : 'Open the Membership section to choose a plan.'}
          </p>
        </div>
      </div>
    </SectionCard>
  )
}
