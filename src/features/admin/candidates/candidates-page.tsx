import { useMemo, useState } from 'react'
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
import { useSearchParams } from 'react-router-dom'
import { ACTIVE_STAGES } from '@/features/admin/dashboard/data/dashboard'
import { useNavigate } from 'react-router-dom'
import { Download, Kanban, Plus, Table2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { usePermissions } from '@/lib/permissions'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { ViewToggleGroup, ViewToggleOption } from '@/components/view-toggle'
import {
  DataTable,
  DataTableFacetedFilter,
  DataTablePagination,
  DataTableToolbar,
  ViewTabs,
  useDataTable,
} from '@/components/data-table'
import { AddCandidateSheet } from './components/add-candidate-sheet'
import { CandidateProfileSheet } from './components/candidate-profile-sheet'
import { RejectCandidateDialog } from './components/reject-candidate-dialog'
import { HiredDialog } from '@/features/admin/candidates/components/hired-dialog'
import { SendOfferDialog } from '@/features/admin/candidates/components/send-offer-dialog'
import { BulkActionsMenu } from './components/bulk-actions-menu'
import { createCandidateColumns } from './components/candidate-columns'
import { CandidateKanbanBoard } from './components/candidate-kanban-board'
import {
  PIPELINE_STAGES,
  SOURCES,
  useAdvanceStage,
  useMoveToStage,
  useCandidates,
  useBulkUpdateCandidates,
  useRejectCandidate,
  type BulkPatch,
  type Candidate,
  type PipelineStage,
} from './api'
import { orderedStageKeys, stageLabel, usePipelineStageConfig } from './pipeline-stage-config-api'
import { downloadCsv, type CsvColumn } from '@/lib/csv'

type PageView = 'grid' | 'kanban'
/**
 * `Active` is not a stage — it is the four non-terminal ones together.
 *
 * It exists because the Dashboard's "Active candidates" tile counts exactly
 * those and then linked here, where the list showed everyone including Hired
 * and Rejected. A tester read that as the count being wrong. The number was
 * right; there was nowhere to land that agreed with it.
 */
type StageView = PipelineStage | 'All' | 'Active'

/** Which fields the toolbar's search box looks at. */
function matchesQuery(candidate: Candidate, query: string) {
  return [
    candidate.name,
    candidate.email,
    candidate.id,
    candidate.role,
    candidate.department,
    candidate.owner,
    candidate.source,
  ].some((field) => field.toLowerCase().includes(query))
}

/** Exported columns, chosen for a spreadsheet rather than mirroring the
 * grid: the on-screen table hides fields behind a drawer, and an export
 * that omitted them would be worth less than the copy-paste it replaces. */
const EXPORT_COLUMNS: CsvColumn<Candidate>[] = [
  { header: 'Name', value: (row: Candidate) => row.name },
  { header: 'Email', value: (row: Candidate) => row.email },
  { header: 'Role', value: (row: Candidate) => row.role },
  { header: 'Department', value: (row: Candidate) => row.department },
  { header: 'Stage', value: (row: Candidate) => row.stage },
  { header: 'In stage since', value: (row: Candidate) => row.stageSince ?? '' },
  { header: 'Source', value: (row: Candidate) => row.source },
  { header: 'Rating', value: (row: Candidate) => row.rating },
  { header: 'Owner', value: (row: Candidate) => row.owner },
  { header: 'Skills', value: (row: Candidate) => row.skills.join('; ') },
  { header: 'Applied', value: (row: Candidate) => row.createdAt },
  { header: 'Last activity', value: (row: Candidate) => row.lastActivity },
]

export function CandidatesPage() {
  const { canWriteHiring } = usePermissions()
  const navigate = useNavigate()
  const { companyId } = useCurrentCompany()
  const [pageView, setPageView] = useState<PageView>('grid')
  // Seeded from the URL so the Dashboard tile can link straight to the set
  // it counted. Read once — this is an initial value, not a bound param.
  const [searchParams] = useSearchParams()
  const [stageView, setStageView] = useState<StageView>(
    searchParams.get('stage') === 'Active' ? 'Active' : 'All',
  )
  const [kanbanQuery, setKanbanQuery] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [viewCandidate, setViewCandidate] = useState<Candidate | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Candidate | null>(null)

  const { data: companyCandidates = [], isLoading, isError } = useCandidates(companyId)
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  // Both move paths lead to the same place when the destination is Hired.
  const [hiredCandidate, setHiredCandidate] = useState<Candidate | null>(null)
  const [leavingHired, setLeavingHired] = useState<{
    candidate: Candidate
    stage: PipelineStage
    proceed: () => void
  } | null>(null)
  const [offerCandidate, setOfferCandidate] = useState<Candidate | null>(null)
  const advanceStage = useAdvanceStage({
    onHired: setHiredCandidate,
    onReachedOffer: setOfferCandidate,
  })
  const moveToStage = useMoveToStage({
    onHired: setHiredCandidate,
    onReachedOffer: setOfferCandidate,
    confirmLeavingHired: (candidate, stage, proceed) =>
      setLeavingHired({ candidate, stage, proceed }),
  })
  const rejectCandidate = useRejectCandidate()
  const bulkUpdate = useBulkUpdateCandidates(companyId)

  const stageViews = useMemo<StageView[]>(
    () => ['All', 'Active', ...orderedStageKeys(stageConfig)],
    [stageConfig],
  )

  // Shared by the grid's row-actions column and the kanban board's card menu
  // — one set of handlers, same mutations, whichever view is on screen.
  // Write actions only for roles that may use them — an INTERVIEWER's menu
  // is just "View profile". The API enforces the same rule.
  const candidateActions = {
    onViewProfile: setViewCandidate,
    ...(canWriteHiring
      ? {
          onAdvanceStage: (candidate: Candidate) => advanceStage.mutate(candidate),
          onScheduleInterview: (candidate: Candidate) => {
            navigate('/admin/interviews/new', { state: { candidateId: candidate.id } })
          },
          onReject: setRejectTarget,
        }
      : {}),
  }

  const columns = createCandidateColumns(candidateActions)

  // The kanban board has no `DataTable` instance to filter through, so it
  // gets its own small text search rather than wiring into the grid's
  // toolbar filter state — the stage tabs and faceted filters (role/source/
  // owner) stay grid-only, since every stage is already its own column here.
  //
  // Stage is deliberately NOT a faceted filter: the tabs above the grid
  // already narrow `visibleCandidates` before the table sees it, so a second
  // stage control filtered the filtered set and returned nothing whenever the
  // two disagreed.
  const kanbanCandidates = useMemo(() => {
    const query = kanbanQuery.trim().toLowerCase()
    return query === ''
      ? companyCandidates
      : companyCandidates.filter((candidate) => matchesQuery(candidate, query))
  }, [companyCandidates, kanbanQuery])

  const visibleCandidates = useMemo(
    () =>
      stageView === 'All'
        ? companyCandidates
        : stageView === 'Active'
          ? companyCandidates.filter((candidate) => ACTIVE_STAGES.includes(candidate.stage))
          : companyCandidates.filter((candidate) => candidate.stage === stageView),
    [companyCandidates, stageView],
  )

  const countByStage = useMemo(() => {
    const counts = new Map<StageView, number>([
      ['All', companyCandidates.length],
      [
        'Active',
        companyCandidates.filter((candidate) => ACTIVE_STAGES.includes(candidate.stage)).length,
      ],
    ])
    for (const stage of PIPELINE_STAGES) {
      counts.set(
        stage,
        companyCandidates.filter((candidate) => candidate.stage === stage)
          .length,
      )
    }
    return counts
  }, [companyCandidates])

  const table = useDataTable({
    data: visibleCandidates,
    columns,
    getRowId: (candidate) => candidate.id,
    initialSorting: [{ id: 'lastActivity', desc: true }],
    globalFilterFn: matchesQuery,
  })

  // Derived straight from `companyCandidates` rather than a module-level
  // `pipelineRoles`/`pipelineOwners` export — besides scoping the *options* by
  // company (not just their counts), this also fixes the staleness gap M3h
  // flagged (a role/owner new since the last full reload not showing up as a
  // facet option), since these now recompute with `companyCandidates`.
  const roleOptions = useMemo(() => {
    const roles = Array.from(
      new Set(companyCandidates.map((candidate) => candidate.role)),
    ).sort()
    return roles.map((role) => ({
      label: role,
      value: role,
      count: companyCandidates.filter((candidate) => candidate.role === role)
        .length,
    }))
  }, [companyCandidates])

  const sourceOptions = useMemo(
    () =>
      SOURCES.map((source) => ({
        label: source,
        value: source,
        count: companyCandidates.filter(
          (candidate) => candidate.source === source,
        ).length,
      })),
    [companyCandidates],
  )

  const ownerOptions = useMemo(() => {
    const owners = Array.from(
      new Set(companyCandidates.map((candidate) => candidate.owner)),
    ).sort()
    return owners.map((owner) => ({
      label: owner,
      value: owner,
      count: companyCandidates.filter(
        (candidate) => candidate.owner === owner,
      ).length,
    }))
  }, [companyCandidates])

  // `getRowId` is the candidate id, so the selection keys *are* the ids —
  // no lookup back into the rows needed.
  const selectedIds = Object.keys(table.state.rowSelection)
  const selectedCount = selectedIds.length

  function applyBulk(patch: BulkPatch) {
    bulkUpdate.mutate(
      { ids: selectedIds, patch },
      // Cleared only on success: leaving the selection intact after a
      // failure is what lets someone retry without re-picking forty rows.
      { onSuccess: () => table.setRowSelection({}) },
    )
  }

  return (
    <>
      <PageHeader
        title="Candidate Pipeline"
        description="The ATS view — every applicant, by stage, across all open roles."
        actions={
          <>
            <ViewToggleGroup label="Candidate Pipeline view">
              <ViewToggleOption
                active={pageView === 'grid'}
                onClick={() => setPageView('grid')}
                label="Grid"
              >
                <Table2 className="size-3.5" />
              </ViewToggleOption>
              <ViewToggleOption
                active={pageView === 'kanban'}
                onClick={() => setPageView('kanban')}
                label="Kanban"
              >
                <Kanban className="size-3.5" />
              </ViewToggleOption>
            </ViewToggleGroup>
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]"
              // Exports what the filters and search have left on screen,
              // across every page — not just the visible one, and not the
              // whole table either.
              onClick={() =>
                downloadCsv(
                  'candidates',
                  EXPORT_COLUMNS,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                )
              }
            >
              <Download />
              <span className="hidden sm:inline">Export</span>
            </Button>
            {canWriteHiring && (
              <Button size="sm" className="text-[13px]" onClick={() => setAddOpen(true)}>
                <Plus />
                Add candidate
              </Button>
            )}
          </>
        }
      />

      <AddCandidateSheet
        open={addOpen}
        companyId={companyId}
        onOpenChange={setAddOpen}
      />

      <CandidateProfileSheet
        candidate={viewCandidate}
        onMoveToStage={
          candidateActions.onAdvanceStage ? (candidate, stage) => moveToStage.mutate(candidate, stage) : undefined
        }
        onOpenChange={(open) => {
          if (!open) setViewCandidate(null)
        }}
      />

      {/* Possible, but not a one-click accident: being hired is a

          fact about the world, not a position in a funnel. */}

      <AlertDialog

        open={leavingHired !== null}

        onOpenChange={(open) => {

          if (!open) setLeavingHired(null)

        }}

      >

        <AlertDialogContent>

          <AlertDialogHeader>

            <AlertDialogTitle>

              Move {leavingHired?.candidate.name} out of Hired?

            </AlertDialogTitle>

            <AlertDialogDescription>

              They are recorded as hired for {leavingHired?.candidate.role}. Moving them

              back to {leavingHired?.stage} does not undo an onboarding record or tell

              them anything — do that separately if it has already started.

            </AlertDialogDescription>

          </AlertDialogHeader>

          <AlertDialogFooter>

            <AlertDialogCancel>Keep as hired</AlertDialogCancel>

            <AlertDialogAction

              onClick={() => {

                leavingHired?.proceed()

                setLeavingHired(null)

              }}

            >

              Move to {leavingHired?.stage}

            </AlertDialogAction>

          </AlertDialogFooter>

        </AlertDialogContent>

      </AlertDialog>


      {/* Sends it, rather than pointing at the form that sends it —
          the stage was one click and the offer was a page. */}
      <SendOfferDialog
        candidate={offerCandidate}
        onOpenChange={(open) => {
          if (!open) setOfferCandidate(null)
        }}
      />



      <HiredDialog

        candidate={hiredCandidate}

        onOpenChange={(open) => {

          if (!open) setHiredCandidate(null)

        }}

      />


      <RejectCandidateDialog
        candidate={rejectTarget}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        onConfirm={(candidate, reason, note) => {
          rejectCandidate.mutate(candidate.id, reason, note)
          setRejectTarget(null)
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
          Couldn't load candidates. Try reloading the page.
        </p>
      ) : pageView === 'grid' ? (
        <>
          <ViewTabs
            label="Filter candidates by stage"
            tabs={stageViews.map((view) => ({
              value: view,
              count: countByStage.get(view) ?? 0,
              // `All` and `Active` are not stages, so there is no
              // per-company label to look up for them.
              label:
                view === 'All' || view === 'Active' ? view : stageLabel(stageConfig, view),
            }))}
            value={stageView}
            onChange={setStageView}
          />

          <DataTable
            table={table}
            // Opening the profile was only ever reachable from the row
            // actions menu. Clicking the row is what every ATS does, and it
            // means the drawer — and the CV inside it — is no longer behind
            // a single small button at the far right of a wide grid.
            onRowClick={setViewCandidate}
            toolbar={
              <DataTableToolbar
                table={table}
                searchPlaceholder="Search candidates, roles, owners…"
                filters={
                  <>
                    <DataTableFacetedFilter
                      column={table.getColumn('role')}
                      title="Role"
                      options={roleOptions}
                    />
                    <DataTableFacetedFilter
                      column={table.getColumn('source')}
                      title="Source"
                      options={sourceOptions}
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
                    <BulkActionsMenu
                      count={selectedCount}
                      pending={bulkUpdate.isPending}
                      onApply={applyBulk}
                    />
                  ) : null
                }
              />
            }
            pagination={<DataTablePagination table={table} />}
            emptyState="No candidates match these filters."
          />
        </>
      ) : (
        <>
          <Input
            value={kanbanQuery}
            onChange={(event) => setKanbanQuery(event.target.value)}
            placeholder="Search candidates, roles, owners…"
            className="mb-3 max-w-sm text-[13px]"
          />
          <CandidateKanbanBoard
            candidates={kanbanCandidates}
            {...candidateActions}
            onMoveToStage={
              // Same permission gate as every other write handler — a
              // read-only role gets no drag affordance and no "Move to".
              candidateActions.onAdvanceStage
                ? (candidate, stage) => moveToStage.mutate(candidate, stage)
                : undefined
            }
          />
        </>
      )}
    </>
  )
}
