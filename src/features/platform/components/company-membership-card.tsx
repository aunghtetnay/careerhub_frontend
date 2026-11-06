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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge, type StatusTone } from '@/components/data-table'
import { ApiError } from '@/lib/api-client'
import type { CompanyPlan } from '@/features/admin/companies/api'
import {
  useActivateMembership,
  useCompanyMembership,
  useExpireMembership,
  useMembershipPlans,
  useMembershipRequests,
  type MembershipStatus,
} from '@/features/admin/membership/api'

const STATUS_TONE: Record<MembershipStatus, StatusTone> = {
  NEVER_MEMBER: 'neutral',
  PENDING: 'warning',
  ACTIVE: 'success',
  EXPIRED: 'danger',
}

const STATUS_LABEL: Record<MembershipStatus, string> = {
  NEVER_MEMBER: 'Never a member',
  PENDING: 'Pending',
  ACTIVE: 'Active',
  EXPIRED: 'Expired',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const formatDate = (iso: string | null) => (iso ? dateFormatter.format(new Date(iso)) : '—')

/**
 * Where a membership is actually activated.
 *
 * This is the offline step: sales takes payment outside the product, then
 * records it here. It is deliberately on the same page as "Approve company"
 * because the two were being confused — approving a company sets
 * `CompanyStatus`, which says the company is legitimate, and says nothing
 * about whether it has paid. Both gates have to pass, and until this panel
 * existed only one of them had a button.
 */
export function CompanyMembershipCard({ companyId }: { companyId: string }) {
  const { data: membership, isLoading } = useCompanyMembership(companyId)
  const { data: plans = [] } = useMembershipPlans()
  const { data: requests = [] } = useMembershipRequests(companyId)
  const activate = useActivateMembership(companyId)
  const expire = useExpireMembership(companyId)

  const [activating, setActivating] = useState(false)
  const [expiring, setExpiring] = useState(false)
  const [expireError, setExpireError] = useState<string | null>(null)
  const [plan, setPlan] = useState<CompanyPlan | ''>('')
  const [expiresAt, setExpiresAt] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (isLoading || !membership) {
    return (
      <SectionCard title="Membership">
        <Skeleton className="h-24 w-full" />
      </SectionCard>
    )
  }

  const planName = (id: CompanyPlan | null) =>
    id ? (plans.find((option) => option.id === id)?.name ?? id) : '—'

  function openActivate() {
    setError(null)
    // Pre-filled with what they asked for, which is the answer nearly every
    // time — sales is confirming a choice, not making one.
    setPlan(membership?.requestedPlan ?? membership?.activePlan ?? '')
    setExpiresAt('')
    setNote('')
    setActivating(true)
  }

  function confirmActivate() {
    setError(null)
    activate.mutate(
      {
        ...(plan ? { plan } : {}),
        ...(expiresAt ? { expiresAt: new Date(`${expiresAt}T23:59:59`).toISOString() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: () => setActivating(false),
        onError: (caught) =>
          setError(caught instanceof ApiError ? caught.message : "Couldn't activate it."),
      },
    )
  }

  return (
    <>
      <SectionCard
        title="Membership"
        description="Activated here after payment is taken offline. Separate from company approval above."
      >
        <dl className="flex flex-col gap-3 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <StatusBadge
                label={STATUS_LABEL[membership.status]}
                tone={STATUS_TONE[membership.status]}
              />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">
              {membership.status === 'ACTIVE' ? 'Active plan' : 'Requested plan'}
            </dt>
            <dd className="font-medium">
              {planName(
                membership.status === 'ACTIVE' ? membership.activePlan : membership.requestedPlan,
              )}
            </dd>
          </div>
          {membership.requestedAt && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Requested</dt>
              <dd className="font-medium">{formatDate(membership.requestedAt)}</dd>
            </div>
          )}
          {membership.activatedAt && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Activated</dt>
              <dd className="font-medium">{formatDate(membership.activatedAt)}</dd>
            </div>
          )}
          {membership.expiresAt && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">
                {membership.status === 'EXPIRED' ? 'Expired on' : 'Expires'}
              </dt>
              <dd className="font-medium">{formatDate(membership.expiresAt)}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-col gap-2 pt-4">
          {membership.status === 'ACTIVE' ? (
            <Button
              size="sm"
              variant="outline"
              className="text-[13px]"
              onClick={() => {
                setExpireError(null)
                setExpiring(true)
              }}
            >
              End membership
            </Button>
          ) : (
            <Button size="sm" className="text-[13px]" onClick={openActivate}>
              {membership.hasBeenMember ? 'Renew membership' : 'Activate membership'}
            </Button>
          )}
        </div>

        {requests.length > 0 && (
          <div className="flex flex-col gap-2 border-t pt-4">
            <p className="text-[11px] font-medium text-muted-foreground uppercase">
              Request history
            </p>
            <ul className="flex flex-col gap-2">
              {requests.map((row) => (
                <li key={row.id} className="flex items-start justify-between gap-3 text-[12.5px]">
                  <span className="min-w-0">
                    <span className="font-medium">{planName(row.plan)}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {row.requestedByName} · {formatDate(row.createdAt)}
                      {row.decisionNote ? ` · ${row.decisionNote}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{row.status}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </SectionCard>

      <AlertDialog open={activating} onOpenChange={setActivating}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate membership</AlertDialogTitle>
            <AlertDialogDescription>
              This unlocks the recruiting platform for the company immediately. The plan also
              sets their open-job and team-seat limits.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activate-plan" className="text-[13px]">
                Plan
              </Label>
              <select
                id="activate-plan"
                className="h-9 rounded-md border bg-transparent px-3 text-[13px] shadow-xs"
                value={plan}
                onChange={(event) => setPlan(event.target.value as CompanyPlan)}
              >
                <option value="">Choose a plan…</option>
                {plans.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activate-expiry" className="text-[13px]">
                Expires <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="activate-expiry"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                className="text-[13px]"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Left blank, the membership does not expire. Once the date passes, access stops
                on its own — nothing has to run.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activate-note" className="text-[13px]">
                Note <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="activate-note"
                placeholder="Invoice or payment reference"
                className="text-[13px]"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>

            {error && <p className="text-[13px] text-destructive">{error}</p>}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {/* `preventDefault` because `AlertDialogAction` closes the
                dialog on click. The error was being set into a dialog that
                had already gone, so activating with a past expiry — which
                the API correctly refuses — looked like the dialog simply
                closing and nothing happening. It now stays open and says
                why, and closes only once the write has actually
                succeeded. */}
            <AlertDialogAction
              disabled={!plan || activate.isPending}
              onClick={(event) => {
                event.preventDefault()
                confirmActivate()
              }}
            >
              {activate.isPending ? 'Activating…' : 'Activate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={expiring} onOpenChange={setExpiring}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End this membership?</AlertDialogTitle>
            <AlertDialogDescription>
              The company loses the recruiting modules immediately and sees a renewal screen.
              Their data is untouched, and their history is kept — reactivating puts them
              straight back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {expireError && <p className="text-[13px] text-destructive">{expireError}</p>}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={expire.isPending}
              onClick={(event) => {
                // Same as Activate: this used to close on click and fire
                // the write blind, so a failure left the operator believing
                // the membership had ended when it had not.
                event.preventDefault()
                setExpireError(null)
                expire.mutate(undefined, {
                  onSuccess: () => setExpiring(false),
                  onError: (caught) =>
                    setExpireError(
                      caught instanceof ApiError ? caught.message : "Couldn't end it.",
                    ),
                })
              }}
            >
              {expire.isPending ? 'Ending…' : 'End membership'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
