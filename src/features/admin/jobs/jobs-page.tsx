import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
import { createJobColumns } from './components/job-columns'
import { PlanUsageNote } from '@/features/admin/settings/components/plan-usage'
import { useCompany } from '@/features/admin/companies/api'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { CloseJobDialog } from './components/close-job-dialog'
import { JobSummarySheet } from './components/job-summary-sheet'
import { downloadCsv, type CsvColumn } from '@/lib/csv'
import {
  JOB_STATUSES,
  useArchiveJob,
  useCloseJob,
  useDuplicateJob,
  useJobs,
  useRestoreJob,
  type Job,
  type JobStatus,
} from './api'

/** `Archived` is not a `JobStatus` — it is a separate list, fetched from a
 * different endpoint. It sits in the same tab row because that is where a
 * user looks for it, not because it is a status. */
type StatusView = JobStatus | 'All' | 'Archived'

const STATUS_VIEWS: StatusView[] = ['All', ...JOB_STATUSES, 'Archived']

/** Which fields the toolbar's search box looks at. */
function matchesQuery(job: Job, query: string) {
  return [
    job.title,
    job.id,
    job.department,
    job.location,
    ...job.tags,
  ].some((field) => field.toLowerCase().includes(query))
}

/** Exported columns, chosen for a spreadsheet rather than mirroring the
 * grid: the on-screen table hides fields behind a drawer, and an export
 * that omitted them would be worth less than the copy-paste it replaces. */
const EXPORT_COLUMNS: CsvColumn<Job>[] = [
  { header: 'Title', value: (row: Job) => row.title },
  { header: 'Department', value: (row: Job) => row.department },
  { header: 'Location', value: (row: Job) => row.location },
  { header: 'Work mode', value: (row: Job) => row.workMode },
  { header: 'Employment type', value: (row: Job) => row.employmentType },
  { header: 'Status', value: (row: Job) => row.status },
  { header: 'Openings', value: (row: Job) => row.openings },
  { header: 'Posted', value: (row: Job) => row.postedAt },
  { header: 'Closes', value: (row: Job) => row.closingDate ?? '' },
  { header: 'Tags', value: (row: Job) => row.tags.join('; ') },
]

export function JobsPage() {
  const navigate = useNavigate()
  const { canWriteHiring } = usePermissions()
  const { companyId } = useCurrentCompany()
  const { data: company } = useCompany(companyId)
  const [statusView, setStatusView] = useState<StatusView>('All')
  const [viewJob, setViewJob] = useState<Job | null>(null)
  const [closeTarget, setCloseTarget] = useState<Job | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Job | null>(null)

  const showingArchive = statusView === 'Archived'
  const { data: companyJobs = [], isLoading, isError } = useJobs(companyId, showingArchive)
  const duplicateJob = useDuplicateJob()
  const closeJob = useCloseJob()
  const archiveJob = useArchiveJob()
  const restoreJob = useRestoreJob()

  const columns = createJobColumns({
    onViewJob: setViewJob,
    // Write actions only for roles that may use them — an INTERVIEWER's
    // row menu is just "View job". The API enforces the same rule.
    ...(canWriteHiring
      ? {
          onEdit: (job: Job) => navigate(`/admin/jobs/${job.id}/edit`),
          onDuplicate: (job: Job) => duplicateJob.mutate(job.id),
          onCloseJob: setCloseTarget,
          // One action or the other, never both — which list you are looking
          // at decides which one makes sense.
          ...(showingArchive
            ? { onRestore: (job: Job) => restoreJob.mutate(job.id) }
            : { onArchive: setArchiveTarget }),
        }
      : {}),
  })

  // The archive is already its own fetch, so there is nothing left to
  // filter by status within it.
  const visibleJobs = useMemo(
    () =>
      statusView === 'All' || showingArchive
        ? companyJobs
        : companyJobs.filter((job) => job.status === statusView),
    [companyJobs, statusView, showingArchive],
  )

  // Counts describe the live list. While the archive is showing, the loaded
  // rows are archived ones, so counting them per status would put the wrong
  // number on every other tab — better no number than a wrong one.
  const counts = useMemo(() => {
    const byStatus = new Map<StatusView, number>()
    if (showingArchive) return byStatus
    byStatus.set('All', companyJobs.length)
    for (const status of JOB_STATUSES) {
      byStatus.set(
        status,
        companyJobs.filter((job) => job.status === status).length,
      )
    }
    return byStatus
  }, [companyJobs, showingArchive])

  const table = useDataTable({
    data: visibleJobs,
    columns,
    getRowId: (job) => job.id,
    initialSorting: [{ id: 'postedAt', desc: true }],
    globalFilterFn: matchesQuery,
  })

  // Departments are now naturally scoped to the current company's own jobs
  // (there's no convenient always-available global array to read anymore) —
  // resolves the "still global across all companies" gap the mock-data pass
  // flagged, as a side effect of the real API's shape rather than a fix of
  // its own.
  const departmentOptions = useMemo(() => {
    const departments = Array.from(new Set(companyJobs.map((job) => job.department))).sort()
    return departments.map((department) => ({
      label: department,
      value: department,
      count: companyJobs.filter((job) => job.department === department).length,
    }))
  }, [companyJobs])

  const statusOptions = useMemo(
    () =>
      JOB_STATUSES.map((status) => ({
        label: status,
        value: status,
        count: counts.get(status) ?? 0,
      })),
    [counts],
  )

  const selectedCount = Object.keys(table.state.rowSelection).length

  return (
    <>
      <PageHeader
        title="Job Management"
        description={
          <>
            Create, publish, and track every requisition.{' '}
            {/* Shown before anyone is refused: a plan limit discovered only
                by hitting a 403 reads as a bug, not as a plan. */}
            <PlanUsageNote
              usage={company?.usage.openJobs}
              noun="open job"
              plan={company?.plan ?? ''}
            />
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]"
              // Exports what the filters and search have left on screen,
              // across every page — not just the visible one, and not the
              // whole table either.
              onClick={() =>
                downloadCsv(
                  'jobs',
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
                <Link to="/admin/jobs/new">
                  <Plus />
                  New job
                </Link>
              </Button>
            )}
          </>
        }
      />

      <JobSummarySheet
        job={viewJob}
        onOpenChange={(open) => {
          if (!open) setViewJob(null)
        }}
      />

      <CloseJobDialog
        job={closeTarget}
        onOpenChange={(open) => {
          if (!open) setCloseTarget(null)
        }}
        onConfirm={(job) => {
          closeJob.mutate(job.id)
          setCloseTarget(null)
        }}
      />

      {/* Archiving is reversible and keeps every applicant, so the dialog
          says so — a confirm that only warns makes people hesitate over the
          safe option. */}
      <AlertDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {archiveTarget?.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              It comes off the job list and the public board, and is closed if it was open.
              Its applicants, interviews and offers are all kept, and you can restore it from
              the Archived tab.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (archiveTarget) archiveJob.mutate(archiveTarget.id)
                setArchiveTarget(null)
              }}
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load requisitions. Try reloading the page.
        </p>
      ) : (
        <>
          <ViewTabs
            label="Filter jobs by status"
            tabs={STATUS_VIEWS.map((view) => ({
              value: view,
              // `undefined`, not 0 — the Archived tab's size is only known
              // once you open it, and "0" would read as "nothing archived".
              count: counts.get(view),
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
            onRowClick={setViewJob}
            toolbar={
              <DataTableToolbar
                table={table}
                searchPlaceholder="Search jobs, locations, tags…"
                filters={
                  <>
                    <DataTableFacetedFilter
                      column={table.getColumn('status')}
                      title="Status"
                      options={statusOptions}
                    />
                    <DataTableFacetedFilter
                      column={table.getColumn('department')}
                      title="Department"
                      options={departmentOptions}
                    />
                  </>
                }
                actions={
                  selectedCount > 0 && canWriteHiring ? (
                    <Button variant="outline" size="sm" className="text-[13px]">
                      Bulk actions ({selectedCount})
                    </Button>
                  ) : null
                }
              />
            }
            pagination={<DataTablePagination table={table} />}
            emptyState="No requisitions match these filters."
          />
        </>
      )}
    </>
  )
}
