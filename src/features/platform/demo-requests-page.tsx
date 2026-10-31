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
  useDemoRequests,
  useUpdateDemoRequestStatus,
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

/**
 * The platform operator's view of every "Request a demo" lead submitted
 * from `/employers` (`features/marketing/employers-page.tsx`'s
 * `DemoRequestSection`) — not scoped to any one company, since most of
 * these predate a `Company` existing at all. Deliberately a plain
 * `ui/table`, not `DataTable`, same "a handful of rows doesn't earn grid
 * chrome" reasoning as Settings' Team section and Companies above it.
 */
export function DemoRequestsPage() {
  const { data: requests = [], isLoading, isError } = useDemoRequests()
  const updateStatus = useUpdateDemoRequestStatus()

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

      <SectionCard title="All requests" contentClassName="p-0">
        {requests.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-muted-foreground">
            No demo requests yet — they'll show up here as soon as one comes in.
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
                <TableRow key={request.id}>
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
                  <TableCell className="px-3">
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
    </>
  )
}
