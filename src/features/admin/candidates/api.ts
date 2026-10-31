import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'
import { toast } from 'sonner'
import type { ScreeningAnswer } from '@/features/admin/jobs/api'

export const PIPELINE_STAGES = [
  'Applied',
  'Screening',
  'Interview',
  'Offer',
  'Hired',
  'Rejected',
] as const
export type PipelineStage = (typeof PIPELINE_STAGES)[number]

export const SOURCES = [
  'Careers page',
  'Referral',
  'LinkedIn',
  'Agency',
  'Job board',
] as const
export type Source = (typeof SOURCES)[number]

export type Candidate = {
  id: string
  companyId: string
  name: string
  email: string
  role: string
  department: string
  stage: PipelineStage
  source: Source
  /** 0 means not yet rated. */
  rating: number
  /** Copied from the applicant's own profile at apply time, then editable
   * here — an HR-added candidate starts with none. This is what Hybrid
   * Matching scores against. */
  skills: string[]
  lastActivity: string
  owner: string
  createdAt: string
  /** Set only for a candidate created via the real seeker-portal apply
   * flow — the `Job` they applied to. Null for one HR added directly. */
  jobId: string | null
  /** Set only for a self-applied candidate — the portal account this
   * application belongs to. Powers the drawer's "Profile & résumé"
   * section (`useCandidateProfile`). Null for an HR-added candidate. */
  userId: string | null
  /** The job's screening questions as they read when the candidate applied,
   * with their answers. Null for an HR-added candidate or a job with no
   * questions. */
  screeningAnswers: ScreeningAnswer[] | null
  /** When this candidate entered the stage they are in now. Lets the board
   * age every card from the list request alone, with no call per row. */
  stageSince: string | null
}

/**
 * Wire values, SCREAMING-free because the API's `RejectionReason` members
 * are these literals. Labels are display-only.
 *
 * Structured *and* countable is the point: free text alone can't be grouped,
 * and a rejection nobody can group is a rejection nobody learns from. The
 * optional note beside it keeps the detail.
 */
export const REJECTION_REASONS = [
  'NotEnoughExperience',
  'SkillsMismatch',
  'FailedScreening',
  'FailedInterview',
  'CompensationMismatch',
  'LocationOrAuthorization',
  'WithdrewOrUnresponsive',
  'PositionClosed',
  'HiredElsewhere',
  'Other',
] as const
export type RejectionReason = (typeof REJECTION_REASONS)[number]

export const REJECTION_REASON_LABEL: Record<RejectionReason, string> = {
  NotEnoughExperience: 'Not enough experience',
  SkillsMismatch: 'Skills mismatch',
  FailedScreening: 'Did not pass screening',
  FailedInterview: 'Did not pass interview',
  CompensationMismatch: 'Compensation mismatch',
  LocationOrAuthorization: 'Location or work authorization',
  WithdrewOrUnresponsive: 'Withdrew or went unresponsive',
  PositionClosed: 'Position closed',
  HiredElsewhere: 'Hired for another role',
  Other: 'Other',
}

export type StageHistoryEntry = {
  id: string
  fromStage: PipelineStage | null
  toStage: PipelineStage
  authorName: string
  reason: RejectionReason | null
  note: string | null
  createdAt: string
  /** How long this stage lasted; for the current stage, how long so far. */
  durationMs: number
  current: boolean
}

export type NewCandidateInput = Pick<
  Candidate,
  'name' | 'email' | 'role' | 'department' | 'source' | 'owner'
>

// The API's `CandidateSource` enum is SCREAMING_SNAKE on the wire (two of
// its five values have a space — `Careers page`/`Job board` — which can't be
// a Prisma identifier, so every value is translated consistently, the same
// `WorkMode`/`EmploymentType` rule). `PipelineStage` needs no translation —
// its members have no spaces or hyphens, same as `JobStatus`.
const sourceMap = createEnumMap<string, Source>([
  ['CAREERS_PAGE', 'Careers page'],
  ['REFERRAL', 'Referral'],
  ['LINKEDIN', 'LinkedIn'],
  ['AGENCY', 'Agency'],
  ['JOB_BOARD', 'Job board'],
])

/** Shape the API actually returns — `source` needs translating, `stage`
 * doesn't. */
type WireCandidate = Omit<Candidate, 'source' | 'stageSince'> & {
  source: string
  stageSince?: string | null
}

function fromWire(candidate: WireCandidate): Candidate {
  return {
    ...candidate,
    source: sourceMap.toFe(candidate.source),
    // Only the list endpoint computes `stageSince`; create and update return
    // the bare row. Both invalidate the list, so the real value arrives with
    // the refetch — this keeps the type honest in between.
    stageSince: candidate.stageSince ?? null,
  }
}

function toWireInput(input: NewCandidateInput) {
  return { ...input, source: sourceMap.toWire(input.source) }
}

const candidatesKey = (companyId: string) => ['candidates', companyId] as const

async function fetchCandidates(companyId: string, jobId?: string): Promise<Candidate[]> {
  const scope = jobId ? `&jobId=${encodeURIComponent(jobId)}` : ''
  const wireCandidates = await apiFetch<WireCandidate[]>(
    `/candidates?companyId=${companyId}${scope}`,
  )
  return wireCandidates.map(fromWire)
}

/** `jobId` scopes the list to one requisition's applicants — what
 * `/admin/jobs/:jobId/pipeline` reads. Omitted, it is the company-wide board,
 * which is what `/admin/candidates` still shows. The key carries `jobId` so
 * the two never share a cache entry. */
export function useCandidates(companyId: string, jobId?: string) {
  return useQuery({
    queryKey: [...candidatesKey(companyId), jobId ?? 'all'] as const,
    queryFn: () => fetchCandidates(companyId, jobId),
    // Same reasoning as `useJobs` — an unresolved `companyId` would otherwise
    // fire a request the API always rejects for a `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

export function useCreateCandidate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewCandidateInput) =>
      apiFetch<WireCandidate>('/candidates', {
        method: 'POST',
        body: JSON.stringify(toWireInput(input)),
      }).then(fromWire),
    onSuccess: (candidate) => {
      queryClient.invalidateQueries({ queryKey: candidatesKey(candidate.companyId) })
    },
  })
}

export function useUpdateCandidate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: Partial<
        NewCandidateInput & {
          stage: PipelineStage
          rating: number
          // Only valid alongside a `stage` change; the API returns 400
          // otherwise rather than dropping it.
          reason: RejectionReason
          reasonNote: string
        }
      >
    }) =>
      apiFetch<WireCandidate>(`/candidates/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          patch.source ? { ...patch, source: sourceMap.toWire(patch.source) } : patch,
        ),
      }).then(fromWire),
    onSuccess: (candidate) => {
      queryClient.invalidateQueries({ queryKey: candidatesKey(candidate.companyId) })
    },
  })
}

/**
 * The happy-path progression, separate from `PIPELINE_STAGES`'s full list —
 * `Rejected` is a branch off the path, not the stage after `Hired`, so it is
 * never what "advance" means. `null` marks a stage nothing advances *from*.
 * Pure client-side lookup (no request), same as `nextStage` was in the mock
 * — only the mutation it feeds into (`useAdvanceStage`) talks to the API.
 */
const STAGE_PROGRESSION: Record<PipelineStage, PipelineStage | null> = {
  Applied: 'Screening',
  Screening: 'Interview',
  Interview: 'Offer',
  Offer: 'Hired',
  Hired: null,
  Rejected: null,
}

export function nextStage(stage: PipelineStage): PipelineStage | null {
  return STAGE_PROGRESSION[stage]
}

/** Thin wrapper over `useUpdateCandidate`, same shape as `useCloseJob` over
 * `useUpdateJob` — the caller doesn't need to know the general-purpose patch
 * shape or recompute `nextStage` itself. A no-op once already terminal. */
/** Move to any stage — backwards and skipping included. `useAdvanceStage`
 * stays for the one-click common case; this is what the kanban's drag and
 * its "Move to" menu call. The API never restricted the target stage: the
 * one-step-forward rule was only ever `nextStage` on the client. */
export type MoveHandlers = {
  onHired?: (candidate: Candidate) => void
  /** Moving someone to the Offer stage without writing one leaves the
   * candidate looking at "Current stage: Offer" with nothing to accept —
   * the stage and the Offers module were never connected. */
  onReachedOffer?: (candidate: Candidate) => void
  /**
   * Asked before taking someone back out of `Hired`.
   *
   * Every other stage is a position in a funnel and moving freely between
   * them is right — real screening goes backwards and sideways. `Hired` is
   * not a position, it is a fact about the world, and undoing it with one
   * click of a menu that sits beside "Advance stage" is too easy for what
   * it means. Still allowed: people do get hired by mistake.
   *
   * Omitted → no confirmation, so callers that have no dialog still work.
   */
  confirmLeavingHired?: (candidate: Candidate, stage: PipelineStage, proceed: () => void) => void
}

export function useMoveToStage(handlers: MoveHandlers | ((candidate: Candidate) => void) = {}) {
  // Accepts the bare callback too, so the earlier call shape keeps working.
  const { onHired, onReachedOffer, confirmLeavingHired } =
    typeof handlers === 'function'
      ? { onHired: handlers, onReachedOffer: undefined, confirmLeavingHired: undefined }
      : handlers
  const update = useUpdateCandidate()

  const run = (candidate: Candidate, stage: PipelineStage) => {
      const from = candidate.stage
      update.mutate(
        { id: candidate.id, patch: { stage } },
        {
          // A stage move is a write with no confirmation, and in the grid —
          // filtered by a stage tab — the row vanishes the moment it lands,
          // which reads as "deleted" or "nothing happened". The toast says
          // what happened; Undo is the only way back short of finding the
          // row again under a different tab.
          onSuccess: () => {
            // Being hired is not a toast. It is the most consequential
            // thing on this screen and the only one with an obvious next
            // action, so it gets the dialog instead.
            if (stage === 'Hired') {
              onHired?.({ ...candidate, stage })
              return
            }
            if (stage === 'Offer' && onReachedOffer) {
              onReachedOffer({ ...candidate, stage })
              return
            }
            toast.success(`${candidate.name} moved to ${stage}`, {
              description: `From ${from}`,
              action: {
                label: 'Undo',
                onClick: () => update.mutate({ id: candidate.id, patch: { stage: from } }),
              },
            })
          },
          onError: () => {
            toast.error(`Couldn't move ${candidate.name}`, {
              description: 'Try again, or reload the page.',
            })
          },
        },
      )
  }

  return {
    ...update,
    mutate: (candidate: Candidate, stage: PipelineStage) => {
      if (candidate.stage === stage) return
      if (candidate.stage === 'Hired' && confirmLeavingHired) {
        confirmLeavingHired(candidate, stage, () => run(candidate, stage))
        return
      }
      run(candidate, stage)
    },
  }
}

export function useAdvanceStage(
  handlers: Pick<MoveHandlers, 'onHired' | 'onReachedOffer'> | ((candidate: Candidate) => void) = {},
) {
  const { onHired, onReachedOffer } =
    typeof handlers === 'function' ? { onHired: handlers, onReachedOffer: undefined } : handlers
  const update = useUpdateCandidate()
  return {
    ...update,
    mutate: (candidate: Candidate) => {
      const next = nextStage(candidate.stage)
      if (!next) return
      update.mutate(
        { id: candidate.id, patch: { stage: next } },
        {
          onSuccess: () => {
            if (next === 'Hired') onHired?.({ ...candidate, stage: next })
            else if (next === 'Offer') onReachedOffer?.({ ...candidate, stage: next })
          },
        },
      )
    },
  }
}

/** Thin wrapper over `useUpdateCandidate` for the one-field "reject" action. */
export function useRejectCandidate() {
  const update = useUpdateCandidate()
  return {
    ...update,
    mutate: (id: string, reason: RejectionReason, note?: string) =>
      update.mutate({
        id,
        patch: { stage: 'Rejected', reason, reasonNote: note?.trim() || undefined },
      }),
  }
}

export const BULK_MAX = 200

export type BulkResult = {
  moved: number
  unchanged: number
  notFound: string[]
}

export type BulkPatch = {
  stage?: PipelineStage
  owner?: string
  reason?: RejectionReason
  reasonNote?: string
}

/**
 * Move or reassign a whole selection in one request. The alternative — one
 * PATCH per row — is what the grid effectively did by hand, and it gets
 * slower and less atomic the more it matters.
 *
 * Reports what happened rather than just "done": a recruiter who selected
 * forty and moved thirty-eight needs to be told, not left to notice.
 */
export function useBulkUpdateCandidates(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, patch }: { ids: string[]; patch: BulkPatch }) =>
      apiFetch<BulkResult>('/candidates/bulk', {
        method: 'PATCH',
        body: JSON.stringify({ ids, ...patch }),
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: candidatesKey(companyId) })
      // Every stage move wrote a history entry, so any open timeline is now
      // stale.
      queryClient.invalidateQueries({ queryKey: ['candidate-stage-history'] })

      const parts: string[] = []
      if (result.moved > 0) parts.push(`${result.moved} moved`)
      if (result.unchanged > 0) parts.push(`${result.unchanged} unchanged`)
      if (result.notFound.length > 0) parts.push(`${result.notFound.length} skipped`)
      toast.success(parts.join(' · ') || 'Nothing to change')
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Couldn't update those candidates.")
    },
  })
}

/** Fetched on demand, when the drawer's timeline is actually looked at —
 * the grid already has `stageSince` for the only number it shows. */
export function useStageHistory(candidateId: string | null) {
  return useQuery({
    queryKey: ['candidate-stage-history', candidateId],
    queryFn: () => apiFetch<StageHistoryEntry[]>(`/candidates/${candidateId}/stage-history`),
    enabled: candidateId !== null,
  })
}

export type CandidateProfileLink = { label: string; url: string }

export type CandidateProfile = {
  phone: string | null
  location: string | null
  headline: string | null
  workAuthorization: string | null
  position: string | null
  /** Monthly, whole units of `expectedSalaryCurrency`. Null = not stated. */
  expectedSalary: number | null
  expectedSalaryCurrency: string
  links: CandidateProfileLink[]
  resumeFileName: string | null
  /** A presigned R2 URL, re-resolved on every fetch — don't cache this
   * beyond the query's own lifetime, it expires. */
  resumeUrl: string | null
  avatarUrl: string | null
}

/** Only meaningful for a self-applied candidate (`candidate.userId` set) —
 * the seeker portal's own real profile data (`context/02_backend_architecture.md`'s
 * M18), read-only here. `enabled` should be `candidate.userId !== null` so
 * this never fires for an HR-added candidate with nothing to show. */
export function useCandidateProfile(companyId: string, candidateId: string, enabled: boolean) {
  return useQuery({
    ...candidateProfileQuery(companyId, candidateId, enabled),
    select: (res) => res.profile,
  })
}

/** The CV sent with this application — may differ from the profile's
 * current one (a job-specific upload, or a profile CV replaced since).
 * Same request as `useCandidateProfile`, so the two share one cache entry. */
export type ApplicationResume = { fileName: string | null; url: string | null }

export function useApplicationResume(companyId: string, candidateId: string, enabled: boolean) {
  return useQuery({
    ...candidateProfileQuery(companyId, candidateId, enabled),
    select: (res) => res.applicationResume,
  })
}

function candidateProfileQuery(companyId: string, candidateId: string, enabled: boolean) {
  return {
    queryKey: ['candidate-profile', companyId, candidateId] as const,
    queryFn: () =>
      apiFetch<{ profile: CandidateProfile | null; applicationResume: ApplicationResume | null }>(
        `/candidates/${candidateId}/profile?companyId=${companyId}`,
      ),
    enabled: enabled && companyId !== '' && candidateId !== '',
  }
}
