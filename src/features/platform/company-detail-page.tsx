import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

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
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge, type StatusTone } from '@/components/data-table'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { useCompany, useUpdateCompany, type CompanyStatus } from '@/features/admin/companies/api'
import { useJobs } from '@/features/admin/jobs/api'
import { CompanyMembershipCard } from './components/company-membership-card'

const STATUS_TONE: Record<CompanyStatus, StatusTone> = {
  Pending: 'warning',
  Active: 'success',
  Suspended: 'danger',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function CompanyDetailPage() {
  const { companyId } = useParams<{ companyId: string }>()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Called unconditionally (Rules of Hooks) even though `companyId` might be
  // missing — `useCompany('')`/`useJobs('')` just return idle/empty results.
  const { data: company, isLoading, isError } = useCompany(companyId ?? '')
  const { data: companyJobs = [] } = useJobs(company?.id ?? '')
  const updateCompany = useUpdateCompany()

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (isError || !company) {
    return (
      <>
        <PageHeader title="Company not found" />
        <Button asChild variant="outline" size="sm" className="text-[13px]">
          <Link to="/platform/companies">
            <ArrowLeft />
            Back to companies
          </Link>
        </Button>
      </>
    )
  }

  const openJobs = companyJobs.filter((job) => job.status === 'Open').length

  // Three states, two directions. Approving a pending company and
  // reactivating a suspended one land on the same value but are different
  // decisions, so the copy below distinguishes them.
  const nextStatus: CompanyStatus = company.status === 'Active' ? 'Suspended' : 'Active'
  const actionLabel =
    company.status === 'Pending'
      ? 'Approve company'
      : company.status === 'Active'
        ? 'Suspend company'
        : 'Reactivate company'

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-[13px]">
        <Link to="/platform/companies">
          <ArrowLeft />
          Back to companies
        </Link>
      </Button>

      <div className="flex items-start justify-between gap-3 pt-3 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{company.companyName}</h1>
          <p className="pt-0.5 text-[13px] text-muted-foreground">
            {company.careersSlug} · {company.plan} plan
          </p>
        </div>
        <StatusBadge label={company.status} tone={STATUS_TONE[company.status]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Company profile">
            <dl className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="text-[11px] text-muted-foreground">Website</dt>
                <dd className="pt-0.5 font-medium">{company.website}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Headquarters</dt>
                <dd className="pt-0.5 font-medium">{company.headquarters}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Support email</dt>
                <dd className="pt-0.5 font-medium">{company.supportEmail}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Created</dt>
                <dd className="pt-0.5 font-medium">
                  {dateFormatter.format(new Date(company.createdAt))}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] text-muted-foreground">About</dt>
                <dd className="pt-0.5 font-medium">{company.about}</dd>
              </div>
            </dl>
          </SectionCard>
        </div>

        <div className="flex flex-col gap-4">
          {/* Directly above Stats and the Actions card, because "Approve
              company" lives there and the two were being mistaken for each
              other — approving sets `CompanyStatus`, this sets whether they
              have paid, and both have to pass. */}
          <CompanyMembershipCard companyId={company.id} />

          <SectionCard title="Stats">
            <dl className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="text-[11px] text-muted-foreground">Team size</dt>
                <dd className="pt-0.5 text-xl font-semibold tracking-tight">
                  {company.teamSize}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Open jobs</dt>
                <dd className="pt-0.5 text-xl font-semibold tracking-tight">{openJobs}</dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard title="Actions">
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                className="text-[13px]"
                onClick={() => navigate('/admin', { state: { companyId: company.id } })}
              >
                View as this company
              </Button>
              <Button
                size="sm"
                variant={company.status === 'Active' ? 'outline' : 'default'}
                className="text-[13px]"
                onClick={() => setConfirmOpen(true)}
              >
                {actionLabel}
              </Button>
            </div>
          </SectionCard>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionLabel.replace(' company', '')} {company.companyName}?
            </AlertDialogTitle>
            {/* The old copy here said suspension cost them /admin access and
                that "job postings stay as they are". Neither was true: status
                was never checked anywhere, so suspension did nothing at all.
                Now it does exactly one thing, and this says what it is. */}
            <AlertDialogDescription>
              {nextStatus === 'Suspended'
                ? `Their ${openJobs} open ${openJobs === 1 ? 'posting' : 'postings'} come off the public job board immediately and stop accepting applications. Their team keeps access to /admin and the postings themselves are untouched — reactivating puts them straight back.`
                : company.status === 'Pending'
                  ? 'They can publish jobs to the public board from this point on. Anything they drafted while waiting stays a draft until they publish it themselves. This does not grant a membership — use the Membership card for that.'
                  : 'Their open postings go back on the public job board and start accepting applications again.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={nextStatus === 'Suspended' ? 'destructive' : 'default'}
              onClick={() => {
                updateCompany.mutate({ id: company.id, patch: { status: nextStatus } })
                setConfirmOpen(false)
              }}
            >
              {nextStatus === 'Suspended'
                ? 'Suspend'
                : company.status === 'Pending'
                  ? 'Approve'
                  : 'Reactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
