import { createColumnHelper, type ColumnDef } from '@tanstack/react-table'
import {
  BadgeCheck,
  CalendarDays,
  CircleDot,
  MoreHorizontal,
  Users,
  Wallet,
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
  PersonCell,
  StatusBadge,
  multiSelectFilter,
  type DataTableFeatures,
} from '@/components/data-table'
import type { Offer } from '../api'
import { STATUS_TONE } from './offer-status-tone'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const column = createColumnHelper<DataTableFeatures, Offer>()

export type OfferColumnActions = {
  onViewOfferLetter: (offer: Offer) => void
  onRequestApproval: (offer: Offer) => void
  /** Puts it in front of the candidate. Until this existed an offer could
   * reach `Pending approval` and go no further, so no candidate ever saw
   * one to accept. */
  onSendOffer: (offer: Offer) => void
  onWithdrawOffer: (offer: Offer) => void
}

/**
 * A factory rather than a static array, same conversion `candidate-columns.tsx`
 * made — the row-actions column needs the page's mutation handlers.
 */
export function createOfferColumns({
  onViewOfferLetter,
  onRequestApproval,
  onSendOffer,
  onWithdrawOffer,
}: OfferColumnActions) {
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
        aria-label={`Select offer for ${row.original.candidateName}`}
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

  column.accessor('baseSalary', {
    meta: { label: 'Compensation', width: 160 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Compensation"
        icon={<Wallet className="size-3.5" />}
      />
    ),
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="whitespace-nowrap tabular-nums">
          {moneyFormatter.format(row.original.baseSalary)}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {row.original.equity === '—'
            ? 'No equity'
            : `${row.original.equity} equity`}
        </span>
      </div>
    ),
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

  column.accessor('approvalsReceived', {
    id: 'approvals',
    meta: { label: 'Approvals', width: 150 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Approvals"
        icon={<BadgeCheck className="size-3.5" />}
      />
    ),
    cell: ({ row }) => {
      const { approvalsReceived, approvers } = row.original
      const complete = approvalsReceived === approvers.length
      return (
        <div className="flex items-center gap-2">
          <AvatarStack names={approvers} />
          <span
            className={cn(
              'tabular-nums',
              complete ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {approvalsReceived}/{approvers.length}
          </span>
        </div>
      )
    },
  }),

  column.accessor('startDate', {
    meta: { label: 'Start date', width: 140 },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Start date"
        icon={<CalendarDays className="size-3.5" />}
      />
    ),
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap">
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

  column.accessor('updatedAt', {
    meta: { label: 'Updated', width: 130 },
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Updated" />
    ),
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {dateFormatter.format(new Date(getValue()))}
      </span>
    ),
  }),

  column.display({
    id: 'actions',
    enableHiding: false,
    meta: { width: 48 },
    cell: ({ row }) => {
      const offer = row.original
      const canWithdraw =
        offer.status !== 'Declined' &&
        offer.status !== 'Expired' &&
        offer.status !== 'Withdrawn'
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={(event) => event.stopPropagation()}
              aria-label={`Actions for offer to ${offer.candidateName}`}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="text-[13px]"
              onSelect={() => onViewOfferLetter(offer)}
            >
              View offer letter
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-[13px]"
              disabled={offer.status !== 'Draft'}
              onSelect={() => onRequestApproval(offer)}
            >
              Request approval
            </DropdownMenuItem>
            {/* Sendable from either internal state — approval is a
                workflow some teams use and others skip, and forcing a
                draft through it just to reach the candidate would be a
                process this app invented. */}
            <DropdownMenuItem
              className="text-[13px]"
              disabled={offer.status !== 'Draft' && offer.status !== 'Pending approval'}
              onSelect={() => onSendOffer(offer)}
            >
              Send to candidate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="text-[13px]"
              disabled={!canWithdraw}
              onSelect={() => onWithdrawOffer(offer)}
            >
              Withdraw offer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }),
  // Same widening as the other grids — see the note in job-columns.tsx.
  ] as unknown as ColumnDef<DataTableFeatures, Offer, unknown>[]
}
