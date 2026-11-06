import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { StatusBadge, type StatusTone } from '@/components/data-table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  COMPANY_PLANS,
  COMPANY_STATUSES,
  useCompaniesPage,
  type CompanyPlan,
  type CompanyStatus,
} from '@/features/admin/companies/api'
import { useJobsForCompanies } from '@/features/admin/jobs/api'
import type { MembershipStatus } from '@/features/admin/membership/api'

const MEMBERSHIP_TONE: Record<MembershipStatus, StatusTone> = {
  NEVER_MEMBER: 'neutral',
  PENDING: 'warning',
  ACTIVE: 'success',
  EXPIRED: 'danger',
}

const MEMBERSHIP_LABEL: Record<MembershipStatus, string> = {
  NEVER_MEMBER: 'None',
  PENDING: 'Pending',
  ACTIVE: 'Active',
  EXPIRED: 'Expired',
}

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

/**
 * The platform operator's view — every company on Career Hub, not one
 * company's own portal. Deliberately a plain `ui/table`, not `DataTable`:
 * same "a handful of rows doesn't earn grid chrome" reasoning as Settings'
 * Team section.
 */
const PAGE_SIZE = 25

const MEMBERSHIP_FILTERS: { value: MembershipStatus; label: string }[] = [
  { value: 'NEVER_MEMBER', label: 'None' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'EXPIRED', label: 'Expired' },
]

/** Shared look for the three filter dropdowns. */
const SELECT_CLASS =
  'h-8 rounded-md border bg-transparent px-2 text-[13px] shadow-xs'

export function CompaniesPage() {
  // Seeded from the URL so the header's global search can hand a term over,
  // and so a filtered view is a link an operator can keep or send to
  // someone else.
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  const [status, setStatus] = useState<CompanyStatus | ''>(
    () => (searchParams.get('status') as CompanyStatus | null) ?? '',
  )
  const [plan, setPlan] = useState<CompanyPlan | ''>(
    () => (searchParams.get('plan') as CompanyPlan | null) ?? '',
  )
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus | ''>(
    () => (searchParams.get('membership') as MembershipStatus | null) ?? '',
  )
  const [page, setPage] = useState(1)
  // Debounced, so typing does not fire a request per keystroke.
  const search = useDeferredValue(query)

  // The header navigates here with a new `?q=`; without this the box would
  // keep whatever was typed the last time this screen mounted.
  const urlQuery = searchParams.get('q') ?? ''
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery)
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery)
    setQuery(urlQuery)
    setPage(1)
  }

  const { data, isLoading, isError } = useCompaniesPage({
    q: search,
    status,
    plan,
    membershipStatus,
    page,
    pageSize: PAGE_SIZE,
  })

  const filtered = status !== '' || plan !== '' || membershipStatus !== ''

  /** Every filter change goes back to page one — staying on page 4 of a
   * result set that now has one page shows an empty table. */
  function applyFilter(next: Partial<Record<'status' | 'plan' | 'membership', string>>) {
    setPage(1)
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    setSearchParams(params, { replace: true })
  }

  function clearFilters() {
    setStatus('')
    setPlan('')
    setMembershipStatus('')
    applyFilter({ status: '', plan: '', membership: '' })
  }

  // Memoised rather than defaulted inline: a fresh `[]` each render would
  // re-run the ids memo below, which drives a query per company.
  const companies = useMemo(() => data?.items ?? [], [data])
  const total = data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const companyIds = useMemo(() => companies.map((company) => company.id), [companies])
  const { data: allJobs } = useJobsForCompanies(companyIds)

  if (isLoading) {
    return (
      <>
        <PageHeader title="Companies" description="Every hiring team on the platform." />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <>
        <PageHeader title="Companies" description="Every hiring team on the platform." />
        <p className="text-[13px] text-destructive">
          Couldn't load companies. Try reloading the page.
        </p>
      </>
    )
  }

  return (
    <>
      {/* There is deliberately no "Add company" button: a company is
          created by its own admin registering from the employers page, and
          an operator-created company would have no owner, no password and
          no verified address. The operator's job starts at approval. */}
      <PageHeader
        title="Companies"
        description="Every hiring team on the platform. Companies register themselves; approve or suspend them here."
      />

      <SectionCard
        title="All companies"
        contentClassName="p-0"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                // Back to the first page: staying on page 4 of a result set
                // that now has one page shows an empty table.
                setPage(1)
              }}
              placeholder="Search name or careers URL…"
              aria-label="Search companies"
              className="h-8 max-w-56 text-[13px]"
            />

            {/* Filtered server-side, so the count and the pagination below
                describe the filtered set rather than the whole estate. */}
            <select
              aria-label="Filter by status"
              className={SELECT_CLASS}
              value={status}
              onChange={(event) => {
                const next = event.target.value as CompanyStatus | ''
                setStatus(next)
                applyFilter({ status: next })
              }}
            >
              <option value="">All statuses</option>
              {COMPANY_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by plan"
              className={SELECT_CLASS}
              value={plan}
              onChange={(event) => {
                const next = event.target.value as CompanyPlan | ''
                setPlan(next)
                applyFilter({ plan: next })
              }}
            >
              <option value="">All plans</option>
              {COMPANY_PLANS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by membership"
              className={SELECT_CLASS}
              value={membershipStatus}
              onChange={(event) => {
                const next = event.target.value as MembershipStatus | ''
                setMembershipStatus(next)
                applyFilter({ membership: next })
              }}
            >
              <option value="">Any membership</option>
              {MEMBERSHIP_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[13px]"
                onClick={clearFilters}
              >
                Clear
              </Button>
            )}
          </div>
        }
      >
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4">Company</TableHead>
              <TableHead className="px-3">Plan</TableHead>
              <TableHead className="px-3">Status</TableHead>
              <TableHead className="px-3">Membership</TableHead>
              <TableHead className="px-3">Team size</TableHead>
              <TableHead className="px-3">Open jobs</TableHead>
              <TableHead className="px-3">Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {companies.map((company) => {
              const openJobs = allJobs.filter(
                (job) => job.companyId === company.id && job.status === 'Open',
              ).length

              return (
                <TableRow key={company.id} className="cursor-pointer">
                  <TableCell className="h-14 px-4">
                    <Link
                      to={`/platform/companies/${company.id}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {company.companyName}
                    </Link>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {company.careersSlug}
                    </p>
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {company.plan}
                  </TableCell>
                  <TableCell className="px-3">
                    <StatusBadge label={company.status} tone={STATUS_TONE[company.status]} />
                  </TableCell>
                  {/* Beside approval, not instead of it: an operator
                      scanning this list needs to see that a company is
                      approved and still has not paid. */}
                  <TableCell className="px-3">
                    <StatusBadge
                      label={MEMBERSHIP_LABEL[company.membershipStatus]}
                      tone={MEMBERSHIP_TONE[company.membershipStatus]}
                    />
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {company.teamSize}
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">{openJobs}</TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {dateFormatter.format(new Date(company.createdAt))}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        {companies.length === 0 && (
          <p className="py-8 text-center text-[13px] text-muted-foreground">
            {search.trim() || filtered
              ? 'No companies match these filters.'
              : 'No companies yet — hiring teams register themselves from the employers page.'}
          </p>
        )}

        {/* Shown whenever there is more than one page, and the count is
            always visible: an operator needs to know whether they are
            looking at the whole estate or the first slice of it. */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
          <span className="text-muted-foreground">
            {total === 0
              ? 'No companies'
              : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`}
          </span>
          {lastPage > 1 && (
            <span className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-[13px]"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground">
                Page {page} of {lastPage}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="text-[13px]"
                disabled={page >= lastPage}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
            </span>
          )}
        </div>
      </SectionCard>
    </>
  )
}
