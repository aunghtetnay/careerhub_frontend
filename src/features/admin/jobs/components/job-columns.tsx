import {
  createColumnHelper,
  type ColumnDef,
} from '@tanstack/react-table'
import {
  Briefcase,
  CalendarDays,
  CircleDot,
  MapPin,
  MoreHorizontal,
  Tag,
  Users,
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
  AvatarStack,
  DataTableColumnHeader,
  EntityLogo,
  StatusBadge,
  TagPillGroup,
  multiSelectFilter,
  type DataTableFeatures,
} from '@/components/data-table'
import type { Job } from '../api'
import { STATUS_TONE } from './job-status-tone'
import { Link } from 'react-router-dom'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const column = createColumnHelper<DataTableFeatures, Job>()

export type JobColumnActions = {
  onViewJob: (job: Job) => void
  onEdit?: (job: Job) => void
  onDuplicate?: (job: Job) => void
  onCloseJob?: (job: Job) => void
  /** Present on the live list. */
  onArchive?: (job: Job) => void
  /** Present on the archive view instead. */
  onRestore?: (job: Job) => void
}

/**
 * A factory rather than a static array, same conversion `candidate-columns.tsx`
 * made — the row-actions column needs the page's mutation handlers, which a
 * module-level constant can't reach.
 */
export function createJobColumns({
  onViewJob,
  onEdit,
  onDuplicate,
  onCloseJob,
  onArchive,
  onRestore,
}: JobColumnActions) {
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
        aria-label={`Select ${row.original.title}`}
        className="translate-y-px"
      />
    ),
  }),

  column.accessor('title', {
    meta: { label: 'Job', width: 280 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Job"
        icon={<Briefcase className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <EntityLogo name={row.original.title} />
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">
            {row.original.title}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {row.original.id} · {row.original.department}
          </p>
        </div>
      </div>
    ),
  }),

  column.accessor('department', {
    meta: { label: 'Department', width: 140 },
    filterFn: multiSelectFilter,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Department" />
    ),
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue()}</span>
    ),
  }),

  column.accessor('location', {
    meta: { label: 'Location', width: 190 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Location"
        icon={<MapPin className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="truncate">{row.original.location}</span>
        <span className="text-[11px] text-muted-foreground">
          {row.original.workMode} · {row.original.employmentType}
        </span>
      </div>
    ),
  }),

  column.accessor('status', {
    meta: { label: 'Status', width: 120 },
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

  column.accessor('candidates', {
    meta: { label: 'Candidates', width: 160 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Candidates"
        icon={<Users className="size-3.5" />}
      />
    ),
    cell: ({ row }) =>
      row.original.candidates === 0 ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        // The count used to be dead text. It is the natural way into this
        // requisition's own board, which is where the work actually happens.
        <Link
          to={`/admin/jobs/${row.original.id}/pipeline`}
          onClick={(event) => event.stopPropagation()}
          className="flex items-center gap-2 hover:underline hover:underline-offset-4"
        >
          <AvatarStack
            names={row.original.candidateNames}
            total={row.original.candidates}
          />
          <span className="text-muted-foreground tabular-nums">
            {row.original.candidates}
          </span>
        </Link>
      ),
  }),

  column.accessor('tags', {
    id: 'tags',
    meta: { label: 'Tags', width: 210 },
    enableSorting: false,
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Tags"
        icon={<Tag className="size-3.5" />}
      />
    ),
    cell: ({ getValue }) => <TagPillGroup labels={getValue()} />,
  }),

  column.accessor('postedAt', {
    meta: { label: 'Posted', width: 130 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Posted"
        icon={<CalendarDays className="size-3.5" />}
      />
    ),
    cell: ({ getValue }) => (
      <span className="text-muted-foreground whitespace-nowrap">
        {dateFormatter.format(new Date(getValue()))}
      </span>
    ),
  }),

  column.display({
    id: 'actions',
    enableHiding: false,
    meta: { width: 48 },
    cell: ({ row }) => {
      const job = row.original
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(event) => event.stopPropagation()}
              aria-label={`Actions for ${job.title}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem
              className="text-[13px]"
              onSelect={() => onViewJob(job)}
            >
              View job
            </DropdownMenuItem>
            {onEdit && (
              <DropdownMenuItem
                className="text-[13px]"
                onSelect={() => onEdit(job)}
              >
                Edit
              </DropdownMenuItem>
            )}
            {onDuplicate && (
              <DropdownMenuItem
                className="text-[13px]"
                onSelect={() => onDuplicate(job)}
              >
                Duplicate
              </DropdownMenuItem>
            )}
            {onCloseJob && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  className="text-[13px]"
                  disabled={job.status === 'Closed'}
                  onSelect={() => onCloseJob(job)}
                >
                  Close job
                </DropdownMenuItem>
              </>
            )}
            {onArchive && (
              <DropdownMenuItem
                variant="destructive"
                className="text-[13px]"
                onSelect={() => onArchive(job)}
              >
                Archive
              </DropdownMenuItem>
            )}
            {onRestore && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-[13px]" onSelect={() => onRestore(job)}>
                  Restore
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }),
  // Column defs have per-column value types; the table option wants one array,
  // so the heterogeneous list is widened here rather than at every call site.
  ] as unknown as ColumnDef<DataTableFeatures, Job, unknown>[]
}
