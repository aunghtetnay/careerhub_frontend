import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PersonAvatar, StatusBadge } from '@/components/data-table'
import { HRIS_TONE } from '@/features/admin/onboarding/components/hris-tone'
import type { Hire, HrisSync } from '@/features/admin/onboarding/api'
import { SectionCard } from '@/components/section-card'
import { syncDetail } from '../data/connectors'

/** Problems first — a sync log nobody has to scroll is a sync log people read. */
const SEVERITY: Record<HrisSync, number> = {
  Failed: 0,
  Pending: 1,
  'Not started': 2,
  Synced: 3,
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

type SyncLogProps = {
  /** The company's onboarding records — passed in since `Hire` is now a
   * real, company-scoped fetch, not a global mock array. */
  hires: Hire[]
  /** Hire id → sync state, owned by the page so the counts stay in step. */
  states: Record<string, HrisSync>
  onRetry: (hireId: string) => void
}

type LogView = 'Needs attention' | 'All records'

const LOG_VIEWS: LogView[] = ['Needs attention', 'All records']

export function SyncLog({ hires, states, onRetry }: SyncLogProps) {
  const [view, setView] = useState<LogView>('Needs attention')

  const rows = useMemo(() => {
    const all = hires.map((hire) => ({
      hire,
      state: states[hire.id] ?? hire.hrisSync,
    }))
    const visible =
      view === 'All records'
        ? all
        : all.filter((row) => row.state !== 'Synced')

    return visible.sort(
      (a, b) =>
        SEVERITY[a.state] - SEVERITY[b.state] ||
        a.hire.startDate.localeCompare(b.hire.startDate),
    )
  }, [hires, states, view])

  const hiddenCount = hires.length - rows.length

  return (
    <SectionCard
      title="Sync log"
      description="Every onboarding record and where its push to the HRIS stands."
      contentClassName="p-0"
      action={
        <Button asChild variant="outline" size="sm" className="text-[13px]">
          <Link to="/admin/onboarding">Open Onboarding</Link>
        </Button>
      }
      footer={
        hiddenCount > 0 ? (
          <span className="mr-auto text-[11px] text-muted-foreground">
            {hiddenCount} synced record{hiddenCount === 1 ? '' : 's'} hidden.
          </span>
        ) : undefined
      }
    >
      <div
        role="group"
        aria-label="Filter the sync log"
        className="flex flex-wrap items-center gap-1 px-3 py-2.5"
      >
        {LOG_VIEWS.map((option) => {
          const isActive = option === view
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isActive}
              onClick={() => setView(option)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                isActive
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              {option}
            </button>
          )
        })}
      </div>

      <div className="border-t">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4">Hire</TableHead>
              <TableHead className="px-3">Start date</TableHead>
              <TableHead className="px-3">Sync</TableHead>
              <TableHead className="px-3">Detail</TableHead>
              <TableHead className="w-24 px-3" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={5}
                  className="h-28 text-center whitespace-normal text-muted-foreground"
                >
                  Every record has reached the HRIS.
                </TableCell>
              </TableRow>
            ) : (
              rows.map(({ hire, state }) => (
                <TableRow key={hire.id}>
                  <TableCell className="h-14 px-4">
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar name={hire.name} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {hire.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {hire.role}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-3">
                    <div className="flex flex-col">
                      <span className="whitespace-nowrap">
                        {dateFormatter.format(new Date(hire.startDate))}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {hire.department}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-3">
                    <StatusBadge label={state} tone={HRIS_TONE[state]} />
                  </TableCell>
                  <TableCell className="px-3 whitespace-normal text-muted-foreground">
                    {syncDetail(hire.id, state)}
                  </TableCell>
                  <TableCell className="px-3">
                    {state === 'Failed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-[13px]"
                        onClick={() => onRetry(hire.id)}
                      >
                        <RefreshCw />
                        Retry
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </SectionCard>
  )
}
