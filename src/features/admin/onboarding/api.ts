import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'

export const ONBOARDING_STATUSES = [
  'Pre-boarding',
  'In progress',
  'Ready for day one',
  'Completed',
  'Blocked',
  'Cancelled',
] as const
export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number]

export const HRIS_SYNC_STATES = [
  'Not started',
  'Pending',
  'Synced',
  'Failed',
] as const
export type HrisSync = (typeof HRIS_SYNC_STATES)[number]

export type Hire = {
  id: string
  companyId: string
  name: string
  role: string
  department: string
  startDate: string
  status: OnboardingStatus
  tasksCompleted: number
  tasksTotal: number
  documentsReceived: number
  documentsRequired: number
  /** The coordinator accountable for this hire reaching day one. */
  owner: string
  hrisSync: HrisSync
  createdAt: string
  /** The accepted `Offer` this onboarding was created from, if linked — see
   * `add-hire-sheet.tsx`'s eligibility filter, which uses this instead of
   * matching by candidate name. Null for the pre-existing seeded rows. */
  offerId: string | null
}

/** One of `offerId` or `candidateId` — an accepted offer, or a candidate
 * already marked Hired in the pipeline. The second route exists because a
 * direct hire has no offer record and used to have no way into onboarding
 * at all. */
export type NewHireInput = Pick<
  Hire,
  'name' | 'role' | 'department' | 'startDate' | 'owner' | 'tasksTotal' | 'documentsRequired'
> & { offerId?: string; candidateId?: string }

// The API's `OnboardingStatus`/`HrisSync` enums are both SCREAMING_SNAKE on
// the wire (every `OnboardingStatus` value but none of `HrisSync`'s has a
// space/hyphen — but following the WorkMode/EmploymentType rule, every value
// in both enums is translated consistently, not just the ones that strictly
// need it).
const statusMap = createEnumMap<string, OnboardingStatus>([
  ['PRE_BOARDING', 'Pre-boarding'],
  ['IN_PROGRESS', 'In progress'],
  ['READY_FOR_DAY_ONE', 'Ready for day one'],
  ['COMPLETED', 'Completed'],
  ['BLOCKED', 'Blocked'],
  ['CANCELLED', 'Cancelled'],
])

const hrisSyncMap = createEnumMap<string, HrisSync>([
  ['NOT_STARTED', 'Not started'],
  ['PENDING', 'Pending'],
  ['SYNCED', 'Synced'],
  ['FAILED', 'Failed'],
])

/** Shape the API actually returns — `status`/`hrisSync` need translating. */
type WireHire = Omit<Hire, 'status' | 'hrisSync'> & { status: string; hrisSync: string }

function fromWire(hire: WireHire): Hire {
  return {
    ...hire,
    status: statusMap.toFe(hire.status),
    hrisSync: hrisSyncMap.toFe(hire.hrisSync),
  }
}

const hiresKey = (companyId: string) => ['hires', companyId] as const

async function fetchHires(companyId: string): Promise<Hire[]> {
  const wireHires = await apiFetch<WireHire[]>(`/hires?companyId=${companyId}`)
  return wireHires.map(fromWire)
}

export function useHires(companyId: string) {
  return useQuery({
    queryKey: hiresKey(companyId),
    queryFn: () => fetchHires(companyId),
    // Same reasoning as `useJobs`/`useCandidates`/`useInterviews`/`useOffers`
    // — an unresolved `companyId` would otherwise fire a request the API
    // always rejects for a `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

export function useCreateHire() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewHireInput) =>
      apiFetch<WireHire>('/hires', {
        method: 'POST',
        body: JSON.stringify(input),
      }).then(fromWire),
    onSuccess: (hire) => {
      queryClient.invalidateQueries({ queryKey: hiresKey(hire.companyId) })
    },
  })
}

type HirePatch = Partial<
  NewHireInput & {
    status: OnboardingStatus
    tasksCompleted: number
    documentsReceived: number
    hrisSync: HrisSync
  }
>

export function useUpdateHire() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: HirePatch }) =>
      apiFetch<WireHire>(`/hires/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          patch.status || patch.hrisSync
            ? {
                ...patch,
                ...(patch.status ? { status: statusMap.toWire(patch.status) } : {}),
                ...(patch.hrisSync ? { hrisSync: hrisSyncMap.toWire(patch.hrisSync) } : {}),
              }
            : patch,
        ),
      }).then(fromWire),
    onSuccess: (hire) => {
      queryClient.invalidateQueries({ queryKey: hiresKey(hire.companyId) })
    },
  })
}

/** Thin wrapper over `useUpdateHire`, same shape as `useCloseJob`/
 * `useCancelInterview`. A no-op unless `hrisSync === 'Failed'` — matches the
 * existing "Retry HRIS sync" label, which only makes sense to offer once
 * something has actually failed. A real retry would transition through
 * `'Pending'` first; there's no async/polling layer here to simulate that,
 * so this is an optimistic "retry succeeded", same as the mock. */
export function useRetryHrisSync() {
  const update = useUpdateHire()
  return {
    ...update,
    mutate: (hire: Hire) => {
      if (hire.hrisSync !== 'Failed') return
      update.mutate({ id: hire.id, patch: { hrisSync: 'Synced' } })
    },
  }
}

/** Thin wrapper over `useUpdateHire` for cancelling onboarding. Deliberately
 * its own status, not a reuse of `Blocked` (which means "stuck on something
 * external, still trying," and has its own "needs attention" dashboard
 * meaning). A no-op once already `Completed` or `Cancelled`. */
export function useCancelOnboarding() {
  const update = useUpdateHire()
  return {
    ...update,
    mutate: (hire: Hire) => {
      if (hire.status === 'Completed' || hire.status === 'Cancelled') return
      update.mutate({ id: hire.id, patch: { status: 'Cancelled' } })
    },
  }
}
