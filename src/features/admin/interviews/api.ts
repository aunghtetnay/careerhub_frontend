import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'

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

export type Interview = {
  id: string
  companyId: string
  candidateName: string
  role: string
  type: InterviewType
  status: InterviewStatus
  mode: InterviewMode
  /** Provisional (the earliest proposed slot) while `status = 'Needs
   * scheduling'`; local ISO date-time for the start of the interview once
   * confirmed. */
  scheduledAt: string
  durationMins: number
  /** How the candidate joins. Required by mode server-side: a link for
   * Video, an address for On-site. Phone may be blank, since the default
   * arrangement is that the company calls the number already on file. */
  meetingLink: string | null
  location: string | null
  panel: string[]
  /** How many of the panel have submitted their scorecard. */
  scorecardsSubmitted: number
  /** Real link to the `Candidate` this round is against — the same
   * candidate `NewInterviewPage`'s picker already selects. Null for an
   * older interview scheduled before this link existed. */
  candidateId: string | null
  /** Only non-empty while `status = 'Needs scheduling'` — cleared once the
   * candidate confirms one via their portal. */
  proposedSlots: string[]
}

export type NewInterviewInput = Pick<
  Interview,
  'candidateName' | 'role' | 'type' | 'mode' | 'durationMins' | 'panel'
> & {
  meetingLink?: string
  location?: string
  candidateId?: string
  /** Exactly one of `scheduledAt`/`proposedSlots` — "Schedule now" sends the
   * former, "Propose times to candidate" the latter (requires
   * `candidateId`). */
  scheduledAt?: string
  proposedSlots?: string[]
}

// The API's `InterviewStatus`/`InterviewType`/`InterviewMode` enums are all
// SCREAMING_SNAKE on the wire (every value but `Technical`/`Video`/`Phone`
// has a space or hyphen, so — following the WorkMode/EmploymentType rule —
// every value in all three is translated consistently, not just the ones
// that strictly need it).
const statusMap = createEnumMap<string, InterviewStatus>([
  ['NEEDS_SCHEDULING', 'Needs scheduling'],
  ['SCHEDULED', 'Scheduled'],
  ['AWAITING_FEEDBACK', 'Awaiting feedback'],
  ['COMPLETED', 'Completed'],
  ['CANCELLED', 'Cancelled'],
  ['NO_SHOW', 'No-show'],
])

const typeMap = createEnumMap<string, InterviewType>([
  ['PHONE_SCREEN', 'Phone screen'],
  ['TECHNICAL', 'Technical'],
  ['SYSTEM_DESIGN', 'System design'],
  ['CULTURE_FIT', 'Culture fit'],
  ['FINAL_ROUND', 'Final round'],
])

const modeMap = createEnumMap<string, InterviewMode>([
  ['VIDEO', 'Video'],
  ['ON_SITE', 'On-site'],
  ['PHONE', 'Phone'],
])

/** Shape the API actually returns — all three enum fields need translating. */
type WireInterview = Omit<Interview, 'status' | 'type' | 'mode'> & {
  status: string
  type: string
  mode: string
}

function fromWire(interview: WireInterview): Interview {
  return {
    ...interview,
    status: statusMap.toFe(interview.status),
    type: typeMap.toFe(interview.type),
    mode: modeMap.toFe(interview.mode),
  }
}

function toWireInput(input: NewInterviewInput) {
  return { ...input, type: typeMap.toWire(input.type), mode: modeMap.toWire(input.mode) }
}

const interviewsKey = (companyId: string) => ['interviews', companyId] as const

async function fetchInterviews(companyId: string): Promise<Interview[]> {
  const wireInterviews = await apiFetch<WireInterview[]>(`/interviews?companyId=${companyId}`)
  return wireInterviews.map(fromWire)
}

export function useInterviews(companyId: string) {
  return useQuery({
    queryKey: interviewsKey(companyId),
    queryFn: () => fetchInterviews(companyId),
    // Same reasoning as `useJobs`/`useCandidates` — an unresolved `companyId`
    // would otherwise fire a request the API always rejects for a
    // `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

export function useCreateInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewInterviewInput) =>
      apiFetch<WireInterview>('/interviews', {
        method: 'POST',
        body: JSON.stringify(toWireInput(input)),
      }).then(fromWire),
    onSuccess: (interview) => {
      queryClient.invalidateQueries({ queryKey: interviewsKey(interview.companyId) })
    },
  })
}

type InterviewPatch = Partial<
  Omit<NewInterviewInput, 'type' | 'mode'> & {
    type: InterviewType
    mode: InterviewMode
    status: InterviewStatus
    scorecardsSubmitted: number
  }
>

export function useUpdateInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: InterviewPatch }) =>
      apiFetch<WireInterview>(`/interviews/${id}`, {
        method: 'PATCH',
        // `status` is translated here too, not just `type`/`mode`. It was
        // missing, so the one-field actions that only ever send a status —
        // cancel (`Cancelled`) and reschedule (`Scheduled`) — shipped the FE
        // label instead of the wire value and the API rejected the whole
        // PATCH with a 400. Building the body unconditionally rather than
        // only when type/mode are present, for the same reason.
        body: JSON.stringify({
          ...patch,
          ...(patch.type ? { type: typeMap.toWire(patch.type) } : {}),
          ...(patch.mode ? { mode: modeMap.toWire(patch.mode) } : {}),
          ...(patch.status ? { status: statusMap.toWire(patch.status) } : {}),
        }),
      }).then(fromWire),
    onSuccess: (interview) => {
      queryClient.invalidateQueries({ queryKey: interviewsKey(interview.companyId) })
    },
  })
}

/** Thin wrapper over `useUpdateInterview` for the one-field "cancel" action —
 * same shape as `useCloseJob`/`useRejectCandidate`. A no-op once already
 * `Cancelled` or `Completed`, matching the mock's own guard. */
export function useCancelInterview() {
  const update = useUpdateInterview()
  return {
    ...update,
    mutate: (interview: Interview) => {
      if (interview.status === 'Cancelled' || interview.status === 'Completed') return
      update.mutate({ id: interview.id, patch: { status: 'Cancelled' } })
    },
  }
}

/** Thin wrapper over `useUpdateInterview` for rescheduling — sends the full
 * "starts fresh" end state (new slot, `Scheduled`, scorecards reset) in one
 * `PATCH`, the same reasoning `rescheduleInterview` used in the mock. No
 * server-side "reset on reschedule" logic exists — the FE owns that rule. */
export function useRescheduleInterview() {
  const update = useUpdateInterview()
  return {
    ...update,
    mutate: (
      id: string,
      scheduledAt: string,
      durationMins: number,
      join: { meetingLink?: string; location?: string } = {},
    ) =>
      update.mutate({
        id,
        patch: {
          scheduledAt,
          durationMins,
          status: 'Scheduled',
          scorecardsSubmitted: 0,
          // Only sent when non-empty: an empty string would clear a link
          // that the sheet simply did not show for this mode.
          ...(join.meetingLink ? { meetingLink: join.meetingLink } : {}),
          ...(join.location ? { location: join.location } : {}),
        },
      }),
  }
}
