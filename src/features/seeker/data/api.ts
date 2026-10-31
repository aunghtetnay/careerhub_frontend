/**
 * Real API module for the seeker portal, backed by `/portal/*`
 * (`api/src/portal/`) — every route there is scoped to the signed-in
 * `CANDIDATE` session itself, so nothing here takes a `userId`/`companyId`
 * parameter the way the admin `api.ts` modules do.
 *
 * `PublicJob` is imported (type-only) from `features/marketing/data/jobs.ts`
 * rather than redeclared — `/portal/*`'s job payloads are the exact same
 * public-safe shape `/public/jobs` already returns (see
 * `PortalService`'s own `jobSummary` selector), just with `company` still
 * nested rather than flattened. Translating `workMode`/`employmentType` off
 * the wire is still done independently here, though — same
 * every-module-owns-its-own-enum-translation convention
 * `features/marketing/data/jobs.ts`'s own comment already follows for not
 * importing `features/admin/jobs/api.ts`'s private maps.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'
import type { EmploymentType, JobQuestion, WorkMode } from '@/features/admin/jobs/api'
import type { PublicJob } from '@/features/marketing/data/jobs'
import type { SalaryCurrency } from '@/features/marketing/data/jobs'

type WirePortalJob = {
  id: string
  companyId: string
  title: string
  department: string
  location: string
  workMode: string
  employmentType: string
  postedAt: string
  tags: string[]
  requirements: string[]
  openings: number
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: SalaryCurrency
  closingDate: string | null
  /** Never sent today — `PortalService`'s `jobSummary` leaves questions out,
   * since nothing that reads an application, interview or offer needs to
   * re-ask them. Defaulted to `[]` below so the shape still fits `PublicJob`. */
  questions?: JobQuestion[]
  company: { companyName: string }
}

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

function fromWireJob(job: WirePortalJob): PublicJob {
  return {
    id: job.id,
    companyId: job.companyId,
    companyName: job.company.companyName,
    title: job.title,
    department: job.department,
    location: job.location,
    workMode: workModeMap.toFe(job.workMode),
    employmentType: employmentTypeMap.toFe(job.employmentType),
    postedAt: job.postedAt,
    tags: job.tags,
    requirements: job.requirements,
    openings: job.openings,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    closingDate: job.closingDate,
    questions: job.questions ?? [],
  }
}

/** The canonical 6-stage enum, shown as-is — no per-company relabeling here
 * (`PipelineStageConfig` reads are `STAFF`-only, and one application can
 * belong to a different company than another, so there's no single "the"
 * label config to apply anyway). Zero-translation on the wire, same as the
 * admin `Candidate` module's own `PipelineStage`. */
export const APPLICATION_STAGES = [
  'Applied',
  'Screening',
  'Interview',
  'Offer',
  'Hired',
  'Rejected',
] as const
export type ApplicationStage = (typeof APPLICATION_STAGES)[number]

export type Application = {
  id: string
  jobId: string
  stage: ApplicationStage
  /** Set when the candidate pulled out. The stage is `Rejected` either way
   * — the recruiter's board has to be right — but being turned down and
   * changing your mind are different things, and this screen must not tell
   * someone they were rejected when they withdrew. */
  withdrawnAt: string | null
  lastActivity: string
  createdAt: string
  job: PublicJob
}

type WireApplication = {
  id: string
  jobId: string
  stage: ApplicationStage
  withdrawnAt: string | null
  lastActivity: string
  createdAt: string
  job: WirePortalJob
}

function fromWireApplication(application: WireApplication): Application {
  return { ...application, job: fromWireJob(application.job) }
}

export const INTERVIEW_STATUSES = [
  'Needs scheduling',
  'Scheduled',
  'Awaiting feedback',
  'Completed',
  'Cancelled',
  'No-show',
] as const
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number]

export const INTERVIEW_TYPES = [
  'Phone screen',
  'Technical',
  'System design',
  'Culture fit',
  'Final round',
] as const
export type InterviewType = (typeof INTERVIEW_TYPES)[number]

export const INTERVIEW_MODES = ['Video', 'On-site', 'Phone'] as const
export type InterviewMode = (typeof INTERVIEW_MODES)[number]

const interviewStatusMap = createEnumMap<string, InterviewStatus>([
  ['NEEDS_SCHEDULING', 'Needs scheduling'],
  ['SCHEDULED', 'Scheduled'],
  ['AWAITING_FEEDBACK', 'Awaiting feedback'],
  ['COMPLETED', 'Completed'],
  ['CANCELLED', 'Cancelled'],
  ['NO_SHOW', 'No-show'],
])

const interviewTypeMap = createEnumMap<string, InterviewType>([
  ['PHONE_SCREEN', 'Phone screen'],
  ['TECHNICAL', 'Technical'],
  ['SYSTEM_DESIGN', 'System design'],
  ['CULTURE_FIT', 'Culture fit'],
  ['FINAL_ROUND', 'Final round'],
])

const interviewModeMap = createEnumMap<string, InterviewMode>([
  ['VIDEO', 'Video'],
  ['ON_SITE', 'On-site'],
  ['PHONE', 'Phone'],
])

export type Interview = {
  id: string
  type: InterviewType
  status: InterviewStatus
  mode: InterviewMode
  /** Provisional (the earliest proposed slot) while `status = 'Needs
   * scheduling'`, confirmed once the candidate picks one. */
  scheduledAt: string
  durationMins: number
  /** How to join. The one thing the candidate actually needs, and the one
   * thing this screen could not show before these existed. */
  meetingLink: string | null
  location: string | null
  /** Only non-empty while `status = 'Needs scheduling'`. */
  proposedSlots: string[]
  /** Interviewer names. */
  panel: string[]
}

/** `Interview` plus which application it belongs to — only `/portal/interviews`
 * (a flat list spanning every application) needs this; the application
 * detail page already knows its own job from the page it's on. */
export type MyInterview = Interview & { job: PublicJob }

type WireInterview = Omit<Interview, 'status' | 'type' | 'mode'> & {
  status: string
  type: string
  mode: string
}

type WireMyInterview = WireInterview & { candidate: { job: WirePortalJob } }

function fromWireInterview(interview: WireInterview): Interview {
  return {
    ...interview,
    status: interviewStatusMap.toFe(interview.status),
    type: interviewTypeMap.toFe(interview.type),
    mode: interviewModeMap.toFe(interview.mode),
  }
}

function fromWireMyInterview(interview: WireMyInterview): MyInterview {
  return { ...fromWireInterview(interview), job: fromWireJob(interview.candidate.job) }
}

// Candidate-visible subset only — `Draft`/`Pending approval` are internal HR
// states `PortalService` never returns to a candidate (see its own comment).
export const OFFER_STATUSES = ['Sent', 'Accepted', 'Declined', 'Expired', 'Withdrawn'] as const
export type OfferStatus = (typeof OFFER_STATUSES)[number]

const offerStatusMap = createEnumMap<string, OfferStatus>([
  ['SENT', 'Sent'],
  ['ACCEPTED', 'Accepted'],
  ['DECLINED', 'Declined'],
  ['EXPIRED', 'Expired'],
  ['WITHDRAWN', 'Withdrawn'],
])

export type Offer = {
  id: string
  baseSalary: number
  /** Inherited from the job, which is posted in kyat by default — this was
   * typed as the literal `'USD'` and rendered with a `$`, which is wrong
   * for most offers made on this platform. */
  currency: string
  equity: string
  startDate: string
  /** The deadline to respond. Null for offers made before deadlines
   * existed — those stay open, which is the kinder reading. */
  expiresAt: string | null
  status: OfferStatus
}

export type MyOffer = Offer & { job: PublicJob }

type WireOffer = Omit<Offer, 'status'> & { status: string }
type WireMyOffer = WireOffer & { candidate: { job: WirePortalJob } }

function fromWireOffer(offer: WireOffer): Offer {
  return { ...offer, status: offerStatusMap.toFe(offer.status) }
}

function fromWireMyOffer(offer: WireMyOffer): MyOffer {
  return { ...fromWireOffer(offer), job: fromWireJob(offer.candidate.job) }
}

/** One entry per stage the application has been through, oldest first.
 * Deliberately only the stage and when — the rejection reason, the internal
 * note and the recruiter's name are not sent here at all. */
export type ApplicationTimelineEntry = {
  id: string
  toStage: ApplicationStage
  createdAt: string
}

export type ApplicationDetail = Application & {
  interviews: Interview[]
  offers: Offer[]
  timeline: ApplicationTimelineEntry[]
}

type WireApplicationDetail = WireApplication & {
  interviews: WireInterview[]
  offers: WireOffer[]
  timeline: ApplicationTimelineEntry[]
}

function fromWireApplicationDetail(application: WireApplicationDetail): ApplicationDetail {
  return {
    ...fromWireApplication(application),
    interviews: application.interviews.map(fromWireInterview),
    offers: application.offers.map(fromWireOffer),
    timeline: application.timeline,
  }
}

const applicationsKey = ['portal-applications'] as const

/**
 * Pull out of an application. There was no way to do this: once applied, it
 * stayed in someone's pipeline forever.
 *
 * Both the list and the detail are invalidated, since the stage changes on
 * one and `withdrawnAt` appears on both.
 */
export function useWithdrawApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<ApplicationDetail>(`/portal/applications/${id}/withdraw`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKey })
      queryClient.invalidateQueries({ queryKey: ['portal-application'] })
    },
  })
}
const applicationKey = (id: string) => ['portal-applications', id] as const
const savedJobsKey = ['portal-saved-jobs'] as const
const interviewsKey = ['portal-interviews'] as const
const offersKey = ['portal-offers'] as const

/** `enabled` defaults to `true` for the seeker portal's own pages (always
 * reached behind `<RequireSession types={['CANDIDATE']}>`, so a session
 * always exists there). The marketing site's pages pass `isCandidate`
 * explicitly — reachable signed out or as `STAFF`/`PLATFORM_OPERATOR`,
 * neither of which `/portal/*` accepts, so firing this unconditionally
 * would 401 on every page view. */
export function useMyApplications(enabled = true) {
  return useQuery({
    queryKey: applicationsKey,
    queryFn: async () => {
      const wire = await apiFetch<WireApplication[]>('/portal/applications')
      return wire.map(fromWireApplication)
    },
    enabled,
  })
}

/** Convenience over `useMyApplications` for a quick "have I already applied
 * to this job" check — the job detail page's Apply button. */
export function useAppliedJobIds(enabled = true) {
  const { data = [] } = useMyApplications(enabled)
  return new Set(data.map((application) => application.jobId))
}

export function useMyApplication(id: string) {
  return useQuery({
    queryKey: applicationKey(id),
    queryFn: async () => {
      const wire = await apiFetch<WireApplicationDetail>(`/portal/applications/${id}`)
      return fromWireApplicationDetail(wire)
    },
    enabled: id !== '',
  })
}

export type ApplyInput = {
  jobId: string
  /** A CV uploaded just for this application (`uploadResumeFile`). Omitted =
   * the API attaches the profile CV, if there is one. */
  resume?: UploadedResume
  answers: { questionId: string; answer: string }[]
}

export function useApplyToJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ jobId, resume, answers }: ApplyInput) =>
      apiFetch<WireApplication>(`/portal/jobs/${jobId}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          ...(resume ? { resumeKey: resume.key, resumeFileName: resume.fileName } : {}),
          answers,
        }),
      }).then(fromWireApplication),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationsKey })
      // An applied-to job drops out of recommendations (see `preferences.ts`).
      queryClient.invalidateQueries({ queryKey: ['portal-recommended-jobs'] })
    },
  })
}

/** Same `enabled` reasoning as `useMyApplications`. */
export function useSavedJobs(enabled = true) {
  return useQuery({
    queryKey: savedJobsKey,
    queryFn: async () => {
      const wire = await apiFetch<WirePortalJob[]>('/portal/saved-jobs')
      return wire.map(fromWireJob)
    },
    enabled,
  })
}

/** Convenience over `useSavedJobs` for a quick "is this job saved" check —
 * `JobCard`'s bookmark button, on the marketing board and the portal alike. */
export function useSavedJobIds(enabled = true) {
  const { data = [] } = useSavedJobs(enabled)
  return new Set(data.map((job) => job.id))
}

export function useSaveJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string) =>
      apiFetch<void>(`/portal/jobs/${jobId}/save`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: savedJobsKey })
    },
  })
}

export function useUnsaveJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string) =>
      apiFetch<void>(`/portal/jobs/${jobId}/save`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: savedJobsKey })
    },
  })
}

export function useMyInterviews() {
  return useQuery({
    queryKey: interviewsKey,
    queryFn: async () => {
      const wire = await apiFetch<WireMyInterview[]>('/portal/interviews')
      return wire.map(fromWireMyInterview)
    },
  })
}

export function useScheduleInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, scheduledAt }: { id: string; scheduledAt: string }) =>
      apiFetch<WireInterview>(`/portal/interviews/${id}/schedule`, {
        method: 'PATCH',
        body: JSON.stringify({ scheduledAt }),
      }).then(fromWireInterview),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: interviewsKey })
      queryClient.invalidateQueries({ queryKey: applicationsKey })
    },
  })
}

export function useMyOffers() {
  return useQuery({
    queryKey: offersKey,
    queryFn: async () => {
      const wire = await apiFetch<WireMyOffer[]>('/portal/offers')
      return wire.map(fromWireMyOffer)
    },
  })
}

export function useRespondToOffer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Accepted' | 'Declined' }) =>
      apiFetch<WireOffer>(`/portal/offers/${id}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({ status: offerStatusMap.toWire(status) }),
      }).then(fromWireOffer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: offersKey })
      queryClient.invalidateQueries({ queryKey: applicationsKey })
    },
  })
}

export type ProfileLink = { label: string; url: string }

export type Profile = {
  name: string
  email: string
  phone: string | null
  location: string | null
  headline: string | null
  workAuthorization: string | null
  /** The role they hold or are going for — free text. */
  position: string | null
  /** Monthly, whole units of `expectedSalaryCurrency`. Null = not stated. */
  expectedSalary: number | null
  expectedSalaryCurrency: SalaryCurrency
  /** Copied onto each application at apply time, which is what Hybrid
   * Matching scores against — so keeping it current is worth doing. */
  skills: string[]
  links: ProfileLink[]
  resumeFileName: string | null
  /** A presigned R2 URL, re-resolved on every fetch — never cache this
   * beyond the query's own lifetime, it expires. */
  resumeUrl: string | null
  /** Presigned R2 URL for the profile photo — same expiry caveat. */
  avatarUrl: string | null
}

export type ProfilePatch = Partial<
  Pick<
    Profile,
    | 'phone'
    | 'location'
    | 'headline'
    | 'workAuthorization'
    | 'position'
    | 'expectedSalary'
    | 'expectedSalaryCurrency'
    | 'skills'
    | 'links'
  > & {
    resumeKey: string
    resumeFileName: string
    /** `null` removes the photo. */
    avatarKey: string | null
  }
>

export const AVATAR_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/** Client-side mirror of the API's own checks, so a wrong file is refused
 * before any upload starts. The API (and R2, via the signed size) still
 * enforce both. */
export function avatarFileProblem(file: File): string | null {
  if (!(AVATAR_CONTENT_TYPES as readonly string[]).includes(file.type)) {
    return 'Use a JPG, PNG, or WebP image.'
  }
  if (file.size > AVATAR_MAX_BYTES) return 'Keep the photo under 2 MB.'
  return null
}

export const RESUME_EXTENSIONS = ['pdf', 'doc', 'docx'] as const
export const RESUME_MAX_BYTES = 5 * 1024 * 1024

/** Content type derived from the extension rather than read off `file.type`:
 * browsers report Word documents inconsistently and sometimes hand back an
 * empty string, but the API needs the exact value it signs into the URL. */
const RESUME_CONTENT_TYPE: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

function resumeExtension(file: File): string {
  return file.name.split('.').pop()?.toLowerCase() ?? ''
}

/** Client-side mirror of the API's own checks, same as `avatarFileProblem` —
 * the API and R2 still enforce both, this only saves a failed round trip. */
export function resumeFileProblem(file: File): string | null {
  if (!(RESUME_EXTENSIONS as readonly string[]).includes(resumeExtension(file))) {
    return 'Upload a PDF or Word document (.pdf, .doc, or .docx).'
  }
  if (file.size > RESUME_MAX_BYTES) return 'Keep the file under 5 MB.'
  return null
}

const profileKey = ['portal-profile'] as const

/** `enabled` so shared chrome (the account menu) can mount this for any
 * signed-in user and only fetch for a candidate. */
export function useMyProfile(enabled = true) {
  return useQuery({
    queryKey: profileKey,
    queryFn: () => apiFetch<Profile>('/portal/profile'),
    enabled,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (patch: ProfilePatch) =>
      apiFetch<Profile>('/portal/profile', { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKey, profile)
      // Position and headline feed recommendations (`targetRoles` API-side).
      queryClient.invalidateQueries({ queryKey: ['portal-recommended-jobs'] })
    },
  })
}

export type UploadedResume = { key: string; fileName: string }

/** Steps 1–2 of the résumé upload, shared by the profile page and the apply
 * dialog: 1) ask our API for a presigned PUT URL, 2) `PUT` the raw file
 * straight to R2 with a plain `fetch` (not our API — no auth header, no JSON
 * body). What happens to the returned key is the caller's business — the
 * profile saves it, an application sends it with the apply request. */
export async function uploadResumeFile(file: File): Promise<UploadedResume> {
  const problem = resumeFileProblem(file)
  if (problem) throw new Error(problem)

  // Must match the `Content-Type` sent on the PUT below exactly — R2 rejects
  // the upload otherwise, since the API signed this value into the URL.
  const contentType = RESUME_CONTENT_TYPE[resumeExtension(file)]

  const { uploadUrl, key } = await apiFetch<{ uploadUrl: string; key: string }>(
    '/portal/profile/resume-upload-url',
    {
      method: 'POST',
      body: JSON.stringify({ fileName: file.name, contentType, contentLength: file.size }),
    },
  )

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': contentType },
  })
  if (!uploadRes.ok) throw new Error("Couldn't upload the file. Try again.")

  return { key, fileName: file.name }
}

/** `uploadResumeFile`, then step 3: `PATCH /portal/profile` to persist the
 * new `resumeKey`/`resumeFileName` once the upload succeeds. */
export function useUploadResume() {
  const queryClient = useQueryClient()
  const updateProfile = useUpdateProfile()
  return useMutation({
    mutationFn: async (file: File) => {
      const { key, fileName } = await uploadResumeFile(file)
      return updateProfile.mutateAsync({ resumeKey: key, resumeFileName: fileName })
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKey, profile)
    },
  })
}

/** Same three-step direct-to-R2 flow as `useUploadResume`, with the byte
 * size sent up front — the API signs it into the URL, so R2 rejects a body
 * of any other size. */
export function useUploadAvatar() {
  const queryClient = useQueryClient()
  const updateProfile = useUpdateProfile()
  return useMutation({
    mutationFn: async (file: File) => {
      const problem = avatarFileProblem(file)
      if (problem) throw new Error(problem)

      const { uploadUrl, key } = await apiFetch<{ uploadUrl: string; key: string }>(
        '/portal/profile/avatar-upload-url',
        {
          method: 'POST',
          body: JSON.stringify({ fileName: file.name, contentType: file.type, contentLength: file.size }),
        },
      )

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      })
      if (!uploadRes.ok) throw new Error("Couldn't upload the photo. Try again.")

      return updateProfile.mutateAsync({ avatarKey: key })
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKey, profile)
    },
  })
}

export function useRemoveAvatar() {
  const updateProfile = useUpdateProfile()
  return useMutation({ mutationFn: () => updateProfile.mutateAsync({ avatarKey: null }) })
}
