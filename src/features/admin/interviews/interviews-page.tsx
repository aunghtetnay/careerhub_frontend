import { downloadCsv, type CsvColumn } from '@/lib/csv'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { usePermissions } from '@/lib/permissions'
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
import { toInstant } from '@/lib/datetime'
import { createInterviewColumns } from './components/interview-columns'
import { CancelInterviewDialog } from './components/cancel-interview-dialog'
import { InterviewSummarySheet } from './components/interview-summary-sheet'
import { RescheduleInterviewSheet } from './components/reschedule-interview-sheet'
import {
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  useCancelInterview,
  useInterviews,
  useRescheduleInterview,
  type Interview,
  type InterviewStatus,
} from './api'

type StatusView = InterviewStatus | 'All'

const STATUS_VIEWS: StatusView[] = ['All', ...INTERVIEW_STATUSES]

/** Which fields the toolbar's search box looks at. */
function matchesQuery(interview: Interview, query: string) {
  return [
    interview.candidateName,
    interview.id,
    interview.role,
    interview.type,
    interview.mode,
    ...interview.panel,
  ].some((field) => field.toLowerCase().includes(query))
}

/** Exported columns, chosen for a spreadsheet rather than mirroring the
 * grid: the on-screen table hides fields behind a drawer, and an export
 * that omitted them would be worth less than the copy-paste it replaces. */
const EXPORT_COLUMNS: CsvColumn<Interview>[] = [
  { header: 'Candidate', value: (row: Interview) => row.candidateName },
  { header: 'Role', value: (row: Interview) => row.role },
  { header: 'Type', value: (row: Interview) => row.type },
  { header: 'Mode', value: (row: Interview) => row.mode },
  { header: 'Status', value: (row: Interview) => row.status },
  { header: 'Scheduled at', value: (row: Interview) => row.scheduledAt },
  { header: 'Duration (mins)', value: (row: Interview) => row.durationMins },
  { header: 'Panel', value: (row: Interview) => row.panel.join('; ') },
  { header: 'Scorecards in', value: (row: Interview) => `${row.scorecardsSubmitted}/${row.panel.length}` },
]

export function InterviewsPage() {
  const { canWriteHiring } = usePermissions()
  const { companyId } = useCurrentCompany()
  const [statusView, setStatusView] = useState<StatusView>('All')
  const [viewInterview, setViewInterview] = useState<Interview | null>(null)
  const [rescheduleTarget, setRescheduleTarget] = useState<Interview | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Interview | null>(null)

  const { data: companyInterviews = [], isLoading, isError } = useInterviews(companyId)
  const cancelInterview = useCancelInterview()
  const rescheduleInterview = useRescheduleInterview()

  const columns = createInterviewColumns({
    onViewScorecards: setViewInterview,
    ...(canWriteHiring
      ? { onReschedule: setRescheduleTarget, onCancelInterview: setCancelTarget }
      : {}),
  })

  // Status is deliberately NOT also a faceted filter. The tabs below narrow
  // `visibleInterviews` before the table ever sees it, so a second status
  // control filtered the already-filtered set and emptied the grid whenever
  // the two disagreed. Type stays a facet — nothing else filters on it.
  const visibleInterviews = useMemo(
    () =>
      statusView === 'All'
        ? companyInterviews
        : companyInterviews.filter((interview) => interview.status === statusView),
    [companyInterviews, statusView],
  )

  const countByStatus = useMemo(() => {
    const counts = new Map<StatusView, number>([['All', companyInterviews.length]])
    for (const status of INTERVIEW_STATUSES) {
      counts.set(
        status,
        companyInterviews.filter((interview) => interview.status === status).length,
      )
    }
    return counts
  }, [companyInterviews])

  const table = useDataTable({
    data: visibleInterviews,
    columns,
    getRowId: (interview) => interview.id,
    // Soonest first: upcoming interviews are the ones that need attention.
    initialSorting: [{ id: 'scheduledAt', desc: false }],
    globalFilterFn: matchesQuery,
  })

  const typeOptions = useMemo(
    () =>
      INTERVIEW_TYPES.map((type) => ({
        label: type,
        value: type,
        count: companyInterviews.filter((interview) => interview.type === type).length,
      })),
    [companyInterviews],
  )

  const selectedCount = Object.keys(table.state.rowSelection).length

  return (
    <>
      <PageHeader
        title="Interview Management"
        description="Schedule panels, collect scorecards, and run debriefs."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]"
              onClick={() =>
                downloadCsv(
                  'interviews',
                  EXPORT_COLUMNS,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                )
              }
            >
              <Download />
              <span className="hidden sm:inline">Export</span>
            </Button>
            {canWriteHiring && (
              <Button size="sm" className="text-[13px]" asChild>
                <Link to="/admin/interviews/new">
                  <Plus />
                  Schedule interview
                </Link>
              </Button>
            )}
          </>
        }
      />

      <InterviewSummarySheet
        interview={viewInterview}
        onOpenChange={(open) => {
          if (!open) setViewInterview(null)
        }}
      />

      <RescheduleInterviewSheet
        interview={rescheduleTarget}
        onOpenChange={(open) => {
          if (!open) setRescheduleTarget(null)
        }}
        onConfirm={(interview, values) => {
          rescheduleInterview.mutate(
            interview.id,
            toInstant(values.date, values.time),
            values.durationMins,
            { meetingLink: values.meetingLink, location: values.location },
          )
          setRescheduleTarget(null)
        }}
      />

      <CancelInterviewDialog
        interview={cancelTarget}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        onConfirm={(interview) => {
          cancelInterview.mutate(interview)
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
          Couldn't load interviews. Try reloading the page.
        </p>
      ) : (
        <>
          <ViewTabs
            label="Filter interviews by status"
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
            onRowClick={setViewInterview}
            toolbar={
              <DataTableToolbar
                table={table}
                searchPlaceholder="Search candidates, panels, roles…"
                filters={
                  <>
                    <DataTableFacetedFilter
                      column={table.getColumn('type')}
                      title="Type"
                      options={typeOptions}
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
            emptyState="No interviews match these filters."
          />
        </>
      )}
    </>
  )
}
