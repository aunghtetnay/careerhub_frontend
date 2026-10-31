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
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { usePermissions } from '@/lib/permissions'
import { CandidateKanbanBoard } from '@/features/admin/candidates/components/candidate-kanban-board'
import { CandidateProfileSheet } from '@/features/admin/candidates/components/candidate-profile-sheet'
import { RejectCandidateDialog } from '@/features/admin/candidates/components/reject-candidate-dialog'
import { HiredDialog } from '@/features/admin/candidates/components/hired-dialog'
import { SendOfferDialog } from '@/features/admin/candidates/components/send-offer-dialog'
import {
  useAdvanceStage,
  useCandidates,
  useMoveToStage,
  useRejectCandidate,
  type Candidate,
  type PipelineStage,
} from '@/features/admin/candidates/api'
import { formatSalary, useJob } from './api'

/**
 * One requisition's own pipeline.
 *
 * The company-wide board at `/admin/candidates` mixes every open role into
 * one set of six columns, which stops being workable past a handful of
 * requisitions — a recruiter works *a job*, not a company. This is the same
 * board, the same handlers and the same cards, scoped server-side by
 * `?jobId=` so the columns only ever hold this job's applicants.
 */
export function JobPipelinePage() {
  const { jobId = '' } = useParams()
  const { companyId } = useCurrentCompany()
  const { canWriteHiring } = usePermissions()

  const { data: job, isLoading: jobLoading } = useJob(jobId)
  const { data: candidates = [], isLoading, isError } = useCandidates(companyId, jobId)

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

  const [query, setQuery] = useState('')
  const [viewCandidate, setViewCandidate] = useState<Candidate | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Candidate | null>(null)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q === '') return candidates
    return candidates.filter((candidate) =>
      [candidate.name, candidate.email, candidate.owner].some((field) =>
        field.toLowerCase().includes(q),
      ),
    )
  }, [candidates, query])

  const salary = job ? formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency) : null

  return (
    <>
      <PageHeader
        title={jobLoading ? 'Pipeline' : (job?.title ?? 'Pipeline')}
        description={
          job
            ? [job.department, job.location, salary].filter(Boolean).join(' · ')
            : 'Applicants for this role, by stage.'
        }
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5 text-[13px]">
            <Link to="/admin/jobs">
              <ArrowLeft className="size-3.5" />
              All jobs
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <p className="text-[13px] text-muted-foreground">
          {candidates.length} applicant{candidates.length === 1 ? '' : 's'}
        </p>
        <Input
          id="job-pipeline-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search this pipeline"
          className="h-8 w-full text-[13px] sm:w-64"
          aria-label="Search this pipeline"
        />
      </div>

      {isLoading ? (
        <div className="flex gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-64 w-72 shrink-0 rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load this pipeline. Try reloading the page.
        </p>
      ) : candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed py-16 text-center">
          <p className="text-[13px] text-muted-foreground">
            No applicants for this role yet.
          </p>
        </div>
      ) : (
        <CandidateKanbanBoard
          candidates={visible}
          onViewProfile={setViewCandidate}
          onAdvanceStage={
            canWriteHiring ? (candidate) => advanceStage.mutate(candidate) : undefined
          }
          onMoveToStage={
            canWriteHiring
              ? (candidate, stage) => moveToStage.mutate(candidate, stage)
              : undefined
          }
          onReject={canWriteHiring ? setRejectTarget : undefined}
        />
      )}

      <CandidateProfileSheet
        candidate={viewCandidate}
        onMoveToStage={
          canWriteHiring ? (candidate, stage) => moveToStage.mutate(candidate, stage) : undefined
        }
        onOpenChange={(open) => !open && setViewCandidate(null)}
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
        onOpenChange={(open) => !open && setRejectTarget(null)}
        onConfirm={(candidate, reason, note) => {
          rejectCandidate.mutate(candidate.id, reason, note)
          setRejectTarget(null)
        }}
      />
    </>
  )
}
