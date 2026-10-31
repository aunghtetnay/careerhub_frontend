import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import {
  CalendarDays,
  CircleDot,
  FileText,
  ListChecks,
  MoreHorizontal,
  Plug,
  UserPlus,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  DataTableColumnHeader,
  PersonAvatar,
  PersonCell,
  StatusBadge,
  multiSelectFilter,
  type DataTableFeatures,
} from '@/components/data-table'
import type { Hire } from '../api'
import { HRIS_TONE } from './hris-tone'
import { STATUS_TONE } from './onboarding-status-tone'
import { Progress } from './progress-cell'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const column = createColumnHelper<DataTableFeatures, Hire>()

export type HireColumnActions = {
  onViewChecklist: (hire: Hire) => void
  onRetryHrisSync: (hire: Hire) => void
  onCancelOnboarding: (hire: Hire) => void
}

/**
 * A factory rather than a static array, same conversion `candidate-columns.tsx`
 * made — the row-actions column needs the page's mutation handlers.
 */
export function createHireColumns({
  onViewChecklist,
  onRetryHrisSync,
  onCancelOnboarding,
}: HireColumnActions) {
  return [
  column.display({
    id: 'select',
    enableHiding: false,
    meta: { width: 40 },
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && 'indeterminate')
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all rows on this page"
        className="translate-y-px"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        onClick={(event) => event.stopPropagation()}
        aria-label={`Select onboarding for ${row.original.name}`}
        className="translate-y-px"
      />
    ),
  }),

  column.accessor('name', {
    meta: { label: 'New hire', width: 250 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="New hire"
        icon={<UserPlus className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <PersonAvatar name={row.original.name} />
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">
            {row.original.name}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {row.original.role}
          </p>
        </div>
      </div>
    ),
  }),

  column.accessor('startDate', {
    meta: { label: 'Start date', width: 150 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Start date"
        icon={<CalendarDays className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="whitespace-nowrap">
          {dateFormatter.format(new Date(row.original.startDate))}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {row.original.department}
        </span>
      </div>
    ),
  }),

  column.accessor('status', {
    meta: { label: 'Status', width: 160 },
    filterFn: multiSelectFilter,
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Status"
        icon={<CircleDot className="size-3.5" />}
      />
    ),
    cell: ({ getValue }) => (
      <StatusBadge label={getValue()} tone={STATUS_TONE[getValue()]} />
    ),
  }),

  column.accessor('tasksCompleted', {
    id: 'tasks',
    meta: { label: 'Tasks', width: 110 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Tasks"
        icon={<ListChecks className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <Progress
        done={row.original.tasksCompleted}
        total={row.original.tasksTotal}
      />
    ),
  }),

  column.accessor('documentsReceived', {
    id: 'documents',
    meta: { label: 'Documents', width: 120 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Documents"
        icon={<FileText className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <Progress
        done={row.original.documentsReceived}
        total={row.original.documentsRequired}
      />
    ),
  }),

  column.accessor('owner', {
    meta: { label: 'Owner', width: 170 },
    filterFn: multiSelectFilter,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Owner" />
    ),
    cell: ({ getValue }) => <PersonCell name={getValue()} />,
  }),

  column.accessor('hrisSync', {
    meta: { label: 'HRIS sync', width: 140 },
    filterFn: multiSelectFilter,
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="HRIS sync"
        icon={<Plug className="size-3.5" />}
      />
    ),
    cell: ({ getValue }) => (
      <StatusBadge label={getValue()} tone={HRIS_TONE[getValue()]} />
    ),
  }),

  column.display({
    id: 'actions',
    enableHiding: false,
    meta: { width: 48 },
    cell: ({ row }) => {
      const hire = row.original
      const isTerminal = hire.status === 'Completed' || hire.status === 'Cancelled'
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(event) => event.stopPropagation()}
              aria-label={`Actions for ${hire.name}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="text-[13px]"
              onSelect={() => onViewChecklist(hire)}
            >
              View checklist
            </DropdownMenuItem>
            {/* TODO(api): no document-request/notification system exists yet. */}
            <DropdownMenuItem className="text-[13px]" disabled>
              Request documents
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-[13px]"
              disabled={hire.hrisSync !== 'Failed'}
              onSelect={() => onRetryHrisSync(hire)}
            >
              Retry HRIS sync
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="text-[13px]"
              disabled={isTerminal}
              onSelect={() => onCancelOnboarding(hire)}
            >
              Cancel onboarding
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }),
  // Same widening as the other grids — see the note in job-columns.tsx.
  ] as unknown as ColumnDef<DataTableFeatures, Hire, unknown>[]
}
