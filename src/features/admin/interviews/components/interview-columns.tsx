import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import {
  CalendarDays,
  CircleDot,
  ClipboardCheck,
  MoreHorizontal,
  Users,
} from 'lucide-react'

import { cn } from '@/lib/utils'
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
  PersonAvatar,
  StatusBadge,
  TagPill,
  multiSelectFilter,
  type DataTableFeatures,
} from '@/components/data-table'
import type { Interview } from '../api'
import { STATUS_TONE } from './interview-status-tone'
import { MODE_ICON } from './interview-mode-icon'

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "10:30 – 11:30", derived from the start time plus the duration. */
function timeRange(startIso: string, durationMins: number) {
  const start = new Date(startIso)
  const end = new Date(start.getTime() + durationMins * 60_000)
  return `${timeFormatter.format(start)} – ${timeFormatter.format(end)}`
}

const column = createColumnHelper<DataTableFeatures, Interview>()

export type InterviewColumnActions = {
  onViewScorecards: (interview: Interview) => void
  onReschedule?: (interview: Interview) => void
  onCancelInterview?: (interview: Interview) => void
}

/**
 * A factory rather than a static array, same conversion `candidate-columns.tsx`
 * made — the row-actions column needs the page's mutation handlers.
 */
export function createInterviewColumns({
  onViewScorecards,
  onReschedule,
  onCancelInterview,
}: InterviewColumnActions) {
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
        aria-label={`Select interview with ${row.original.candidateName}`}
        className="translate-y-px"
      />
    ),
  }),

  column.accessor('candidateName', {
    meta: { label: 'Candidate', width: 250 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Candidate"
        icon={<Users className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <PersonAvatar name={row.original.candidateName} />
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">
            {row.original.candidateName}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {row.original.role}
          </p>
        </div>
      </div>
    ),
  }),

  column.accessor('type', {
    meta: { label: 'Type', width: 140 },
    filterFn: multiSelectFilter,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Type" />
    ),
    cell: ({ getValue }) => <TagPill label={getValue()} />,
  }),

  column.accessor('scheduledAt', {
    meta: { label: 'Scheduled', width: 175 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Scheduled"
        icon={<CalendarDays className="size-3.5" />}
      />
    ),
    cell: ({ row }) => {
      const ModeIcon = MODE_ICON[row.original.mode]
      // Nothing moves an interview off `Scheduled` — that is a recruiter
      // action, and one nobody remembers to take. Rather than reclassifying
      // it behind their back, flag it: a round that has happened with no
      // outcome recorded is work, and this is the list they work from.
      const lapsed =
        row.original.status === 'Scheduled' &&
        new Date(row.original.scheduledAt).getTime() +
          row.original.durationMins * 60_000 <
          Date.now()
      return (
        <div className="flex flex-col">
          <span className="whitespace-nowrap">
            {dayFormatter.format(new Date(row.original.scheduledAt))}
          </span>
          <span className="flex items-center gap-1 text-[11px] whitespace-nowrap text-muted-foreground">
            <ModeIcon className="size-3" />
            {timeRange(row.original.scheduledAt, row.original.durationMins)}
          </span>
          {lapsed && (
            <span className="text-[11px] whitespace-nowrap text-amber-700 dark:text-amber-400">
              Outcome not recorded
            </span>
          )}
        </div>
      )
    },
  }),

  column.accessor('status', {
    meta: { label: 'Status', width: 150 },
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

  column.accessor('panel', {
    id: 'panel',
    meta: { label: 'Panel', width: 130 },
    enableSorting: false,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Panel" />
    ),
    cell: ({ getValue }) => <AvatarStack names={getValue()} />,
  }),

  column.accessor('scorecardsSubmitted', {
    id: 'scorecards',
    meta: { label: 'Scorecards', width: 130 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Scorecards"
        icon={<ClipboardCheck className="size-3.5" />}
      />
    ),
    cell: ({ row }) => {
      const { scorecardsSubmitted, panel } = row.original
      const complete = scorecardsSubmitted === panel.length
      return (
        <span
          className={cn(
            'tabular-nums',
            complete ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {scorecardsSubmitted}/{panel.length}
        </span>
      )
    },
  }),

  column.display({
    id: 'actions',
    enableHiding: false,
    meta: { width: 48 },
    cell: ({ row }) => {
      const interview = row.original
      const isTerminal =
        interview.status === 'Cancelled' || interview.status === 'Completed'
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(event) => event.stopPropagation()}
              aria-label={`Actions for interview with ${interview.candidateName}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="text-[13px]"
              onSelect={() => onViewScorecards(interview)}
            >
              View scorecards
            </DropdownMenuItem>
            {onReschedule && (
              <DropdownMenuItem
                className="text-[13px]"
                disabled={interview.status === 'Completed'}
                onSelect={() => onReschedule(interview)}
              >
                Reschedule
              </DropdownMenuItem>
            )}
            {/* TODO(api): no notification system exists yet to actually
                remind anyone. Shown to write roles only, like Reschedule. */}
            {onReschedule && (
              <DropdownMenuItem className="text-[13px]" disabled>
                Remind panel
              </DropdownMenuItem>
            )}
            {onCancelInterview && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  className="text-[13px]"
                  disabled={isTerminal}
                  onSelect={() => onCancelInterview(interview)}
                >
                  Cancel interview
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }),
  // Same widening as the other grids — see the note in job-columns.tsx.
  ] as unknown as ColumnDef<DataTableFeatures, Interview, unknown>[]
}
