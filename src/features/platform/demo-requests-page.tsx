import { useMemo, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'

import { StatusBadge, type StatusTone } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DEMO_REQUEST_STATUSES,
  useDemoRequests,
  useUpdateDemoRequestStatus,
  type DemoRequest,
  type DemoRequestStatus,
} from './demo-requests-api'

const STATUS_TONE: Record<DemoRequestStatus, StatusTone> = {
  New: 'warning',
  Contacted: 'info',
  Resolved: 'success',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Full timestamp for the detail view — when a lead came in matters when
 * deciding who to call back first, and the day alone does not say it. */
const timestampFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/**
 * The platform operator's view of every "Request a demo" lead submitted
 * from `/employers` (`features/marketing/employers-page.tsx`'s
 * `DemoRequestSection`) — not scoped to any one company, since most of
 * these predate a `Company` existing at all. Deliberately a plain
 * `ui/table`, not `DataTable`, same "a handful of rows doesn't earn grid
 * chrome" reasoning as Settings' Team section and Companies above it.
 */
export function DemoRequestsPage() {
  const { data: allRequests = [], isLoading, isError } = useDemoRequests()
  const updateStatus = useUpdateDemoRequestStatus()
  const [statusFilter, setStatusFilter] = useState<DemoRequestStatus | ''>('')
  const [viewing, setViewing] = useState<DemoRequest | null>(null)

  // Filtered on the client: this list is unpaginated and small, unlike
  // Companies, so a round trip per filter change would buy nothing.
  const requests = useMemo(
    () =>
      statusFilter ? allRequests.filter((row) => row.status === statusFilter) : allRequests,
    [allRequests, statusFilter],
  )

  if (isLoading) {
    return (
      <>
        <PageHeader title="Demo requests" description="Leads from the employers page." />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <>
        <PageHeader title="Demo requests" description="Leads from the employers page." />
        <p className="text-[13px] text-destructive">
          Couldn't load demo requests. Try reloading the page.
        </p>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Demo requests"
        description="Leads from the “Request a demo” form on the public employers page."
      />

      <SectionCard
        title="All requests"
        contentClassName="p-0"
        action={
          <select
            aria-label="Filter by status"
            className="h-8 rounded-md border bg-transparent px-2 text-[13px] shadow-xs"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as DemoRequestStatus | '')}
          >
            <option value="">All statuses</option>
            {DEMO_REQUEST_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        }
      >
        {requests.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-muted-foreground">
            {statusFilter
              ? `No ${statusFilter.toLowerCase()} requests.`
              : "No demo requests yet — they'll show up here as soon as one comes in."}
          </p>
        ) : (
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-4">Contact</TableHead>
                <TableHead className="px-3">Company</TableHead>
                <TableHead className="px-3">Team size</TableHead>
                <TableHead className="px-3">Hiring for</TableHead>
                <TableHead className="px-3">Status</TableHead>
                <TableHead className="px-3">Submitted</TableHead>
                <TableHead className="w-12 px-3" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow
                  key={request.id}
                  className="cursor-pointer"
                  onClick={() => setViewing(request)}
                >
                  <TableCell className="h-14 px-4">
                    <p className="font-medium text-foreground">{request.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {request.email}
                    </p>
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {request.company}
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {request.teamSize}
                  </TableCell>
                  <TableCell className="max-w-56 truncate px-3 text-muted-foreground">
                    {request.hiringFor ?? '—'}
                  </TableCell>
                  <TableCell className="px-3">
                    <StatusBadge label={request.status} tone={STATUS_TONE[request.status]} />
                  </TableCell>
                  <TableCell className="px-3 text-muted-foreground">
                    {dateFormatter.format(new Date(request.createdAt))}
                  </TableCell>
                  {/* The menu sits inside a clickable row, so its own
                      clicks must not also open the detail dialog. */}
                  <TableCell className="px-3" onClick={(event) => event.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${request.name}'s request`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem
                          className="text-[13px]"
                          onSelect={() => setViewing(request)}
                        >
                          View details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[13px]"
                          disabled={request.status === 'Contacted'}
                          onSelect={() =>
                            updateStatus.mutate({ id: request.id, status: 'Contacted' })
                          }
                        >
                          Mark contacted
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-[13px]"
                          disabled={request.status === 'Resolved'}
                          onSelect={() =>
                            updateStatus.mutate({ id: request.id, status: 'Resolved' })
                          }
                        >
                          Mark resolved
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      {/* The table truncates "Hiring for" and shows the address in 11px
          under the name, which is the whole lead in a form nobody can read
          or copy. This is the record as submitted, with the address as a
          mailto so replying is one click rather than a careful retype. */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle>{viewing.name}</DialogTitle>
                <DialogDescription>
                  {viewing.company} · submitted {timestampFormatter.format(new Date(viewing.createdAt))}
                </DialogDescription>
              </DialogHeader>

              <dl className="flex flex-col gap-3 text-[13px]">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="min-w-0 text-right font-medium">
                    <a
                      href={`mailto:${viewing.email}`}
                      className="break-all text-foreground hover:underline"
                    >
                      {viewing.email}
                    </a>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Company</dt>
                  <dd className="text-right font-medium">{viewing.company}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Team size</dt>
                  <dd className="text-right font-medium">{viewing.teamSize}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted-foreground">Hiring for</dt>
                  {/* In full, wrapped — this is the one free-text field on
                      the form and the only thing that says what they want. */}
                  <dd className="min-w-0 text-right font-medium whitespace-pre-wrap">
                    {viewing.hiringFor?.trim() ? viewing.hiringFor : '—'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge
                      label={viewing.status}
                      tone={STATUS_TONE[viewing.status]}
                    />
                  </dd>
                </div>
              </dl>

              <DialogFooter>
                {viewing.status !== 'Contacted' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[13px]"
                    onClick={() => {
                      updateStatus.mutate({ id: viewing.id, status: 'Contacted' })
                      setViewing(null)
                    }}
                  >
                    Mark contacted
                  </Button>
                )}
                {viewing.status !== 'Resolved' && (
                  <Button
                    size="sm"
                    className="text-[13px]"
                    onClick={() => {
                      updateStatus.mutate({ id: viewing.id, status: 'Resolved' })
                      setViewing(null)
                    }}
                  >
                    Mark resolved
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
