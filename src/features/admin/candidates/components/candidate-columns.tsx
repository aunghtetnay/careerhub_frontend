import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import {
  Briefcase,
  CalendarDays,
  CircleDot,
  MoreHorizontal,
  Radio,
  Star,
  User,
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
  TagPill,
  multiSelectFilter,
  type DataTableFeatures,
} from '@/components/data-table'
import { nextStage, type Candidate } from '../api'
import { Rating } from './rating'
import { StageAge } from './stage-age'
import { STAGE_TONE } from './stage-tone'

/** One tone per stage so a row's position in the funnel reads at a glance. */
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const column = createColumnHelper<DataTableFeatures, Candidate>()

export type CandidateColumnActions = {
  onViewProfile: (candidate: Candidate) => void
  onAdvanceStage?: (candidate: Candidate) => void
  onScheduleInterview?: (candidate: Candidate) => void
  onReject?: (candidate: Candidate) => void
}

/**
 * A factory rather than a static array — the row-actions column needs the
 * page's mutation handlers, which a module-level constant can't reach. Every
 * other column is unaffected by this; only `actions` reads `handlers`.
 */
export function createCandidateColumns({
  onViewProfile,
  onAdvanceStage,
  onScheduleInterview,
  onReject,
}: CandidateColumnActions) {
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
          aria-label={`Select ${row.original.name}`}
          className="translate-y-px"
        />
      ),
    }),

    column.accessor('name', {
      meta: { label: 'Candidate', width: 260 },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Candidate"
          icon={<User className="size-3.5" />}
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
              {row.original.email}
            </p>
          </div>
        </div>
      ),
    }),

    column.accessor('role', {
      meta: { label: 'Role applied for', width: 240 },
      filterFn: multiSelectFilter,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Role applied for"
          icon={<Briefcase className="size-3.5" />}
        />
      ),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="truncate">{row.original.role}</span>
          <span className="text-[11px] text-muted-foreground">
            {row.original.department}
          </span>
        </div>
      ),
    }),

    column.accessor('stage', {
      meta: { label: 'Stage', width: 170 },
      filterFn: multiSelectFilter,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Stage"
          icon={<CircleDot className="size-3.5" />}
        />
      ),
      // Stage and how long they have been in it, in one cell. They answer
      // the same question — "where is this person, and are they stuck" — and
      // splitting them across two columns pushed the grid past its
      // container, which silently clipped the actions menu off the right.
      //
      // The five-dot stepper used to live here and does not survive a narrow
      // column. It stays in the drawer and on the kanban card, where there
      // is room for it to mean anything.
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <StatusBadge label={row.original.stage} tone={STAGE_TONE[row.original.stage]} />
          <StageAge since={row.original.stageSince} stage={row.original.stage} />
        </div>
      ),
    }),

    column.accessor('source', {
      meta: { label: 'Source', width: 140 },
      filterFn: multiSelectFilter,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Source"
          icon={<Radio className="size-3.5" />}
        />
      ),
      cell: ({ getValue }) => <TagPill label={getValue()} />,
    }),

    column.accessor('rating', {
      meta: { label: 'Rating', width: 120 },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Rating"
          icon={<Star className="size-3.5" />}
        />
      ),
      cell: ({ getValue }) => <Rating value={getValue()} />,
    }),

    column.accessor('lastActivity', {
      meta: { label: 'Last activity', width: 140 },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Last activity"
          icon={<CalendarDays className="size-3.5" />}
        />
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {dateFormatter.format(new Date(getValue()))}
        </span>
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

    column.display({
      id: 'actions',
      enableHiding: false,
      meta: { width: 48 },
      cell: ({ row }) => {
        const candidate = row.original
        const canAdvance = nextStage(candidate.stage) !== null
        const isTerminal = candidate.stage === 'Hired' || candidate.stage === 'Rejected'

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={(event) => event.stopPropagation()}
                aria-label={`Actions for ${candidate.name}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                className="text-[13px]"
                onSelect={() => onViewProfile(candidate)}
              >
                View profile
              </DropdownMenuItem>
              {onAdvanceStage && (
                <DropdownMenuItem
                  className="text-[13px]"
                  disabled={!canAdvance}
                  onSelect={() => onAdvanceStage(candidate)}
                >
                  {canAdvance ? `Move to ${nextStage(candidate.stage)}` : 'Advance stage'}
                </DropdownMenuItem>
              )}
              {onScheduleInterview && (
                <DropdownMenuItem
                  className="text-[13px]"
                  disabled={isTerminal}
                  onSelect={() => onScheduleInterview(candidate)}
                >
                  Schedule interview
                </DropdownMenuItem>
              )}
              {onReject && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    className="text-[13px]"
                    disabled={candidate.stage === 'Rejected'}
                    onSelect={() => onReject(candidate)}
                  >
                    Reject
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }),
    // Same widening as the jobs grid — see the note in job-columns.tsx.
  ] as unknown as ColumnDef<DataTableFeatures, Candidate, unknown>[]
}
