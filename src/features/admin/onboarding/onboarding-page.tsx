import { downloadCsv, type CsvColumn } from '@/lib/csv'
import { useMemo, useState } from 'react'
import { Download, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import {
  DataTable,
  DataTableFacetedFilter,
  DataTablePagination,
  DataTableToolbar,
  ViewTabs,
  useDataTable,
} from '@/components/data-table'
import { AddHireSheet } from './components/add-hire-sheet'
import { createHireColumns } from './components/hire-columns'
import { CancelOnboardingDialog } from './components/cancel-onboarding-dialog'
import { HireSummarySheet } from './components/hire-summary-sheet'
import {
  HRIS_SYNC_STATES,
  ONBOARDING_STATUSES,
  useCancelOnboarding,
  useHires,
  useRetryHrisSync,
  type Hire,
  type OnboardingStatus,
} from './api'

type StatusView = OnboardingStatus | 'All'

const STATUS_VIEWS: StatusView[] = ['All', ...ONBOARDING_STATUSES]

/** Which fields the toolbar's search box looks at. */
function matchesQuery(hire: Hire, query: string) {
  return [
    hire.name,
    hire.id,
    hire.role,
    hire.department,
    hire.owner,
    hire.hrisSync,
  ].some((field) => field.toLowerCase().includes(query))
}

/** Exported columns, chosen for a spreadsheet rather than mirroring the
 * grid: the on-screen table hides fields behind a drawer, and an export
 * that omitted them would be worth less than the copy-paste it replaces. */
const EXPORT_COLUMNS: CsvColumn<Hire>[] = [
  { header: 'Name', value: (row: Hire) => row.name },
  { header: 'Role', value: (row: Hire) => row.role },
  { header: 'Department', value: (row: Hire) => row.department },
  { header: 'Start date', value: (row: Hire) => row.startDate },
  { header: 'Status', value: (row: Hire) => row.status },
  { header: 'Tasks', value: (row: Hire) => `${row.tasksCompleted}/${row.tasksTotal}` },
  { header: 'Documents', value: (row: Hire) => `${row.documentsReceived}/${row.documentsRequired}` },
  { header: 'Owner', value: (row: Hire) => row.owner },
  { header: 'HRIS sync', value: (row: Hire) => row.hrisSync },
]

export function OnboardingPage() {
  const { companyId } = useCurrentCompany()
  const [statusView, setStatusView] = useState<StatusView>('All')
  const [addOpen, setAddOpen] = useState(false)
  const [viewHire, setViewHire] = useState<Hire | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Hire | null>(null)

  const { data: companyHires = [], isLoading, isError } = useHires(companyId)
  const retryHrisSync = useRetryHrisSync()
  const cancelOnboarding = useCancelOnboarding()

  const columns = createHireColumns({
    onViewChecklist: setViewHire,
    onRetryHrisSync: (hire) => retryHrisSync.mutate(hire),
    onCancelOnboarding: setCancelTarget,
  })

  const visibleHires = useMemo(
    () =>
      statusView === 'All'
        ? companyHires
        : companyHires.filter((hire) => hire.status === statusView),
    [companyHires, statusView],
  )

  const countByStatus = useMemo(() => {
    const counts = new Map<StatusView, number>([['All', companyHires.length]])
    for (const status of ONBOARDING_STATUSES) {
      counts.set(status, companyHires.filter((hire) => hire.status === status).length)
    }
    return counts
  }, [companyHires])

  const table = useDataTable({
    data: visibleHires,
    columns,
    getRowId: (hire) => hire.id,
    // Soonest start first — the hires closest to day one need attention.
    initialSorting: [{ id: 'startDate', desc: false }],
    globalFilterFn: matchesQuery,
  })

  const statusOptions = useMemo(
    () =>
      ONBOARDING_STATUSES.map((status) => ({
        label: status,
        value: status,
        count: countByStatus.get(status) ?? 0,
      })),
    [countByStatus],
  )

  const hrisOptions = useMemo(
    () =>
      HRIS_SYNC_STATES.map((state) => ({
        label: state,
        value: state,
        count: companyHires.filter((hire) => hire.hrisSync === state).length,
      })),
    [companyHires],
  )

  const ownerOptions = useMemo(() => {
    const owners = Array.from(new Set(companyHires.map((hire) => hire.owner))).sort()
    return owners.map((owner) => ({
      label: owner,
      value: owner,
      count: companyHires.filter((hire) => hire.owner === owner).length,
    }))
  }, [companyHires])

  const selectedCount = Object.keys(table.state.rowSelection).length

  return (
    <>
      <PageHeader
        title="Onboarding"
        description="Everything between an accepted offer and a productive day one."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]"
              onClick={() =>
                downloadCsv(
                  'onboarding',
                  EXPORT_COLUMNS,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                )
              }
            >
              <Download />
              <span className="hidden sm:inline">Export</span>
            </Button>
            <Button
              size="sm"
              className="text-[13px]"
              onClick={() => setAddOpen(true)}
            >
              <Plus />
              Add hire
            </Button>
          </>
        }
      />

      <AddHireSheet open={addOpen} onOpenChange={setAddOpen} />

      <HireSummarySheet
        hire={viewHire}
        onOpenChange={(open) => {
          if (!open) setViewHire(null)
        }}
      />

      <CancelOnboardingDialog
        hire={cancelTarget}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        onConfirm={(hire) => {
          cancelOnboarding.mutate(hire)
          setCancelTarget(null)
        }}
      />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load onboarding records. Try reloading the page.
        </p>
      ) : (
        <>
          <ViewTabs
            label="Filter hires by onboarding status"
            tabs={STATUS_VIEWS.map((view) => ({
              value: view,
              count: countByStatus.get(view) ?? 0,
            }))}
            value={statusView}
            onChange={setStatusView}
          />

          <DataTable
            table={table}
            // Same reason as the candidate grid: the summary sheet was only
            // reachable from the row actions menu, which is the last column
            // and the first thing to go when the grid is wider than its
            // container.
            onRowClick={setViewHire}
            toolbar={
              <DataTableToolbar
                table={table}
                searchPlaceholder="Search hires, roles, owners…"
                filters={
                  <>
                    <DataTableFacetedFilter
                      column={table.getColumn('status')}
                      title="Status"
                      options={statusOptions}
                    />
                    <DataTableFacetedFilter
                      column={table.getColumn('hrisSync')}
                      title="HRIS sync"
                      options={hrisOptions}
                    />
                    <DataTableFacetedFilter
                      column={table.getColumn('owner')}
                      title="Owner"
                      options={ownerOptions}
                    />
                  </>
                }
                actions={
                  selectedCount > 0 ? (
                    <Button variant="outline" size="sm" className="text-[13px]">
                      Bulk actions ({selectedCount})
                    </Button>
                  ) : null
                }
              />
            }
            pagination={<DataTablePagination table={table} />}
            emptyState="No hires match these filters."
          />
        </>
      )}
    </>
  )
}
