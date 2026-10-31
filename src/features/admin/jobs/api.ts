import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'
import { toast } from 'sonner'

export const JOB_STATUSES = ['Open', 'Draft', 'Paused', 'Closed'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]

/** Kyat first — it is what this market quotes. Sent as-is; unlike the other
 * job enums these identifiers are already valid on both sides. */
export const SALARY_CURRENCIES = ['MMK', 'USD', 'SGD', 'THB'] as const
export type SalaryCurrency = (typeof SALARY_CURRENCIES)[number]

/** "1,500,000 – 3,000,000 MMK", "From 800,000 MMK", "Up to 5,000,000 MMK", or
 * null when the posting quotes nothing — one formatter so the grid, the
 * summary sheet and the public card can never disagree. */
export function formatSalary(
  min: number | null,
  max: number | null,
  currency: SalaryCurrency,
): string | null {
  const money = (value: number) => value.toLocaleString('en-US')
  if (min != null && max != null) return `${money(min)} – ${money(max)} ${currency}`
  if (min != null) return `From ${money(min)} ${currency}`
  if (max != null) return `Up to ${money(max)} ${currency}`
  return null
}

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const WORK_MODES = ['Remote', 'Hybrid', 'On-site'] as const
export type WorkMode = (typeof WORK_MODES)[number]

/** Zero-translation on the wire — the API's `ScreeningQuestionType` members
 * have no spaces, so these identifiers go both ways as-is and the labels
 * below are purely for display. */
export const SCREENING_QUESTION_TYPES = ['TEXT', 'NUMBER', 'YES_NO', 'CHOICE'] as const
export type ScreeningQuestionType = (typeof SCREENING_QUESTION_TYPES)[number]

export const SCREENING_QUESTION_TYPE_LABELS: Record<ScreeningQuestionType, string> = {
  TEXT: 'Short text',
  NUMBER: 'Number',
  YES_NO: 'Yes / No',
  CHOICE: 'Multiple choice',
}

/** Mirrors `MAX_SCREENING_QUESTIONS`/`MAX.screening*` on the API. */
export const MAX_SCREENING_QUESTIONS = 10
export const SCREENING_PROMPT_MAX = 200
export const SCREENING_OPTION_MAX = 100

/** A screening question the apply dialog asks. `options` is only non-empty
 * for `CHOICE`. */
export type JobQuestion = {
  id: string
  prompt: string
  type: ScreeningQuestionType
  options: string[]
  required: boolean
}

/** What the job form sends — a job's questions are replaced as a whole set
 * on every save, so there is no id to carry. */
export type JobQuestionInput = Omit<JobQuestion, 'id'>

/** One answer as snapshotted onto the application at apply time
 * (`Candidate.screeningAnswers`) — carries the question's own wording, so it
 * still reads right after the job's questions change. */
export type ScreeningAnswer = {
  questionId: string
  prompt: string
  type: ScreeningQuestionType
  answer: string
}

export type Job = {
  id: string
  companyId: string
  title: string
  department: string
  location: string
  workMode: WorkMode
  employmentType: EmploymentType
  status: JobStatus
  openings: number
  candidates: number
  candidateNames: string[]
  postedAt: string
  tags: string[]
  requirements: string[]
  /** Advertised range. Either bound may be null — a posting can quote only a
   * floor ("from 2,000,000"), only a ceiling, or nothing at all. Whole units
   * of `salaryCurrency`, monthly by convention. */
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: SalaryCurrency
  /** ISO date; null = no advertised deadline. */
  closingDate: string | null
  /** Set when the job has been archived — soft-deleted. Non-null rows only
   * appear in the archive view. */
  archivedAt: string | null
  /** In display order. Empty = one-click apply. */
  questions: JobQuestion[]
}

export type NewJobInput = { questions: JobQuestionInput[] } & Pick<
  Job,
  | 'title'
  | 'department'
  | 'location'
  | 'workMode'
  | 'employmentType'
  | 'status'
  | 'openings'
  | 'tags'
  | 'requirements'
  | 'salaryMin'
  | 'salaryMax'
  | 'salaryCurrency'
  | 'closingDate'
>

// The API's `WorkMode`/`EmploymentType` enums are SCREAMING_SNAKE on the wire
// (a hyphenated value like `On-site` can't be a Prisma enum identifier — see
// `api/prisma/schema.prisma`'s comment). Translated at exactly this boundary;
// nothing past this file ever sees `ON_SITE`.
const workModeMap = createEnumMap<string, WorkMode>([
  ['REMOTE', 'Remote'],
  ['HYBRID', 'Hybrid'],
  ['ON_SITE', 'On-site'],
])

const employmentTypeMap = createEnumMap<string, EmploymentType>([
  ['FULL_TIME', 'Full-time'],
  ['PART_TIME', 'Part-time'],
  ['CONTRACT', 'Contract'],
  ['INTERNSHIP', 'Internship'],
])

/** Shape the API actually returns — `JobStatus` needs no translation
 * (`Open`/`Draft`/`Paused`/`Closed` has no spaces or hyphens). */
type WireJob = Omit<Job, 'workMode' | 'employmentType'> & {
  workMode: string
  employmentType: string
}

function fromWire(job: WireJob): Job {
  return {
    ...job,
    workMode: workModeMap.toFe(job.workMode),
    employmentType: employmentTypeMap.toFe(job.employmentType),
  }
}

function toWireInput(input: NewJobInput) {
  return {
    ...input,
    workMode: workModeMap.toWire(input.workMode),
    employmentType: employmentTypeMap.toWire(input.employmentType),
  }
}

/** `archived` is part of the key: the live list and the archive are two
 * different result sets, and sharing a cache entry would make one of them
 * flash the other's contents. */
const jobsKey = (companyId: string, archived = false) =>
  ['jobs', companyId, archived ? 'archived' : 'live'] as const
const jobKey = (id: string) => ['job', id] as const

async function fetchJobs(companyId: string, archived = false): Promise<Job[]> {
  const scope = archived ? '&archived=true' : ''
  const wireJobs = await apiFetch<WireJob[]>(`/jobs?companyId=${companyId}${scope}`)
  return wireJobs.map(fromWire)
}

async function fetchJob(id: string): Promise<Job> {
  const wireJob = await apiFetch<WireJob>(`/jobs/${id}`)
  return fromWire(wireJob)
}

export function useJobs(companyId: string, archived = false) {
  return useQuery({
    queryKey: jobsKey(companyId, archived),
    queryFn: () => fetchJobs(companyId, archived),
    // An empty `companyId` (a call site that hasn't resolved one yet) would
    // otherwise fire a request the API always rejects (it requires a
    // non-empty value for a `PLATFORM_OPERATOR` session) — just don't run it.
    enabled: companyId !== '',
  })
}

/**
 * A `PLATFORM_OPERATOR` session has no company of its own, and the API has
 * no cross-company "all jobs" endpoint (a `STAFF` session is always forced
 * to one company server-side, so there's nothing to expose that a client
 * could misuse) — Platform Admin's per-company reads (open-job counts on
 * the Companies table, the platform Dashboard's `openJobsByCompany`) fan out
 * one `useJobs`-equivalent query per company instead. Fine at the platform's
 * current size (2 seeded companies); reconsider if this ever needs to scale
 * past a handful.
 */
export function useJobsForCompanies(companyIds: string[]) {
  const results = useQueries({
    queries: companyIds.map((companyId) => ({
      queryKey: jobsKey(companyId),
      queryFn: () => fetchJobs(companyId),
    })),
  })

  return {
    data: results.flatMap((result) => result.data ?? []),
    isLoading: results.some((result) => result.isLoading),
    isError: results.some((result) => result.isError),
  }
}

export function useJob(id: string | undefined) {
  return useQuery({
    queryKey: jobKey(id ?? ''),
    queryFn: () => fetchJob(id!),
    enabled: id !== undefined,
  })
}

export function useCreateJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewJobInput) =>
      apiFetch<WireJob>('/jobs', {
        method: 'POST',
        body: JSON.stringify(toWireInput(input)),
      }).then(fromWire),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: jobsKey(job.companyId) })
    },
  })
}

export function useUpdateJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<NewJobInput> }) =>
      apiFetch<WireJob>(`/jobs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          patch.workMode || patch.employmentType
            ? {
                ...patch,
                ...(patch.workMode ? { workMode: workModeMap.toWire(patch.workMode) } : {}),
                ...(patch.employmentType
                  ? { employmentType: employmentTypeMap.toWire(patch.employmentType) }
                  : {}),
              }
            : patch,
        ),
      }).then(fromWire),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: jobsKey(job.companyId) })
      queryClient.invalidateQueries({ queryKey: jobKey(job.id) })
    },
  })
}

/**
 * Archive, not delete. A job owns its applicants, interviews, offers and
 * hires, so deleting the row would destroy the hiring record of everyone who
 * ever applied to it — which is why the API offers no hard delete either.
 *
 * Both lists are invalidated: the job leaves one and joins the other.
 */
export function useArchiveJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<WireJob>(`/jobs/${id}`, { method: 'DELETE' }).then(fromWire),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs', job.companyId] })
      toast.success('Job archived. Its applicants and history are kept.')
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Couldn't archive that job.")
    },
  })
}

export function useRestoreJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<WireJob>(`/jobs/${id}/restore`, { method: 'POST' }).then(fromWire),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs', job.companyId] })
      // Restored as Closed, never straight back to Open — republishing is a
      // decision, and has to pass the plan check like any other.
      toast.success('Job restored as Closed. Publish it again when you are ready.')
    },
  })
}

export function useDuplicateJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<WireJob>(`/jobs/${id}/duplicate`, { method: 'POST' }).then(fromWire),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: jobsKey(job.companyId) })
    },
  })
}

/** Thin wrapper over `useUpdateJob` for the one-field "close" action — same
 * mutation, just a narrower call site so `CloseJobDialog`'s caller doesn't
 * need to know the general-purpose patch shape. */
export function useCloseJob() {
  const update = useUpdateJob()
  return {
    ...update,
    mutate: (id: string) => update.mutate({ id, patch: { status: 'Closed' } }),
    mutateAsync: (id: string) => update.mutateAsync({ id, patch: { status: 'Closed' } }),
  }
}
