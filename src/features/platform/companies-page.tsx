import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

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
import { useCompaniesPage, type CompanyStatus } from '@/features/admin/companies/api'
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

export function CompaniesPage() {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  // Debounced, so typing does not fire a request per keystroke.
  const search = useDeferredValue(query)
  const { data, isLoading, isError } = useCompaniesPage({ q: search, page, pageSize: PAGE_SIZE })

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
      <PageHeader
        title="Companies"
        description="Every hiring team on the platform."
      />

      <SectionCard
        title="All companies"
        contentClassName="p-0"
        action={
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              // Back to the first page: staying on page 4 of a result set
              // that now has one page shows an empty table.
              setPage(1)
            }}
            placeholder="Search name or careers URL…"
            className="h-8 max-w-56 text-[13px]"
          />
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
            {search.trim() ? `No companies match "${search.trim()}".` : 'No companies yet.'}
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
