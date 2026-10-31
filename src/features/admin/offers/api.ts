import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { toast } from 'sonner'
import { createEnumMap } from '@/lib/enum-map'

export const OFFER_STATUSES = [
  'Draft',
  'Pending approval',
  'Sent',
  'Accepted',
  'Declined',
  'Expired',
  'Withdrawn',
] as const
export type OfferStatus = (typeof OFFER_STATUSES)[number]

export type Offer = {
  id: string
  companyId: string
  candidateName: string
  role: string
  department: string
  /** Annual base, in `currency`. */
  baseSalary: number
  currency: 'USD'
  /** Equity grant as written on the letter; '—' when the role has none. */
  equity: string
  startDate: string
  status: OfferStatus
  approvers: string[]
  /** How many of `approvers` have signed off. */
  approvalsReceived: number
  owner: string
  updatedAt: string
  createdAt: string
  /** Real link to the `Candidate` this offer is for — the same candidate
   * `NewOfferPage`'s picker already selects. Null for an older offer created
   * before this link existed. */
  candidateId: string | null
}

export type NewOfferInput = Pick<
  Offer,
  'candidateName' | 'role' | 'department' | 'baseSalary' | 'equity' | 'startDate' | 'approvers' | 'owner'
> & {
  candidateId?: string
}

// The API's `OfferStatus` enum is SCREAMING_SNAKE on the wire (only `Pending
// approval` has a space, but following the WorkMode/EmploymentType rule,
// every value is translated consistently, not just the one that strictly
// needs it).
const statusMap = createEnumMap<string, OfferStatus>([
  ['DRAFT', 'Draft'],
  ['PENDING_APPROVAL', 'Pending approval'],
  ['SENT', 'Sent'],
  ['ACCEPTED', 'Accepted'],
  ['DECLINED', 'Declined'],
  ['EXPIRED', 'Expired'],
  ['WITHDRAWN', 'Withdrawn'],
])

/** Shape the API actually returns — only `status` needs translating. */
type WireOffer = Omit<Offer, 'status'> & { status: string }

function fromWire(offer: WireOffer): Offer {
  return { ...offer, status: statusMap.toFe(offer.status) }
}

const offersKey = (companyId: string) => ['offers', companyId] as const

async function fetchOffers(companyId: string): Promise<Offer[]> {
  const wireOffers = await apiFetch<WireOffer[]>(`/offers?companyId=${companyId}`)
  return wireOffers.map(fromWire)
}

export function useOffers(companyId: string) {
  return useQuery({
    queryKey: offersKey(companyId),
    queryFn: () => fetchOffers(companyId),
    // Same reasoning as `useJobs`/`useCandidates`/`useInterviews` — an
    // unresolved `companyId` would otherwise fire a request the API always
    // rejects for a `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

export function useCreateOffer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewOfferInput) =>
      apiFetch<WireOffer>('/offers', {
        method: 'POST',
        body: JSON.stringify(input),
      }).then(fromWire),
    onSuccess: (offer) => {
      queryClient.invalidateQueries({ queryKey: offersKey(offer.companyId) })
    },
  })
}

type OfferPatch = Partial<NewOfferInput & { status: OfferStatus; approvalsReceived: number }>

export function useUpdateOffer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OfferPatch }) =>
      apiFetch<WireOffer>(`/offers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          patch.status ? { ...patch, status: statusMap.toWire(patch.status) } : patch,
        ),
      }).then(fromWire),
    onSuccess: (offer) => {
      queryClient.invalidateQueries({ queryKey: offersKey(offer.companyId) })
    },
  })
}

/** Thin wrapper over `useUpdateOffer` for moving a `Draft` offer into the
 * approval chain — same shape as `useCloseJob`/`useCancelInterview`. A no-op
 * guard rather than a thrown error, same "hide, don't error" reasoning the
 * row-actions menus already use via `disabled`.
 *
 * Note: nothing in this app has an approver-facing screen to actually accept
 * an approval, so `approvalsReceived` stays static after this — this action
 * only starts the chain, it doesn't simulate anyone signing off on it. */
export function useRequestApproval() {
  const update = useUpdateOffer()
  return {
    ...update,
    mutate: (offer: Offer) => {
      if (offer.status !== 'Draft') return
      update.mutate({ id: offer.id, patch: { status: 'Pending approval' } })
    },
  }
}

/** Thin wrapper over `useUpdateOffer` for withdrawing an offer. A no-op once
 * already in a terminal state (`Declined`/`Expired`/`Withdrawn`) — nothing
 * left to withdraw. */
/**
 * Puts the offer in front of the candidate.
 *
 * This action did not exist. The row menu offered View letter, Request
 * approval and Withdraw, so an offer could go `Draft → Pending approval`
 * and then nowhere — and the portal only shows a candidate offers that are
 * `Sent`. The result was that **no offer could ever reach a candidate**,
 * so none could be accepted, and everything downstream of acceptance was
 * unreachable code.
 *
 * The API already emails the candidate on this transition; it was only ever
 * waiting to be called.
 */
/**
 * Writes an offer and sends it in one step, from the pipeline.
 *
 * The full offer form asks for equity, approvers and an owner, which is
 * the right shape for a team that routes approvals and the wrong shape for
 * getting an offer in front of someone. Moving a candidate to the Offer
 * stage and then facing that form is why candidates sat at "Current stage:
 * Offer" with nothing to accept — the stage was reachable in one click and
 * the offer was not.
 *
 * Two calls rather than one because `POST /offers` always creates a draft;
 * the status transition is what emails the candidate and starts the
 * response clock.
 */
export function useSendQuickOffer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      candidateId: string
      candidateName: string
      role: string
      department: string
      owner: string
      baseSalary: number
      startDate: string
    }) => {
      const draft = await apiFetch<WireOffer>('/offers', {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          equity: '—',
          // Empty rather than inventing an approver: a team that routes
          // approvals can add them on the offer itself.
          approvers: [],
        }),
      })
      return apiFetch<WireOffer>(`/offers/${draft.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SENT' }),
      }).then(fromWire)
    },
    onSuccess: (offer) => {
      queryClient.invalidateQueries({ queryKey: offersKey(offer.companyId) })
      toast.success(`Offer sent to ${offer.candidateName}`, {
        description: 'They can accept or decline it from their portal.',
      })
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Couldn't send the offer."),
  })
}

export function useSendOffer() {
  const update = useUpdateOffer()
  return {
    ...update,
    mutate: (offer: Offer) =>
      update.mutate(
        { id: offer.id, patch: { status: 'Sent' } },
        {
          onSuccess: () =>
            toast.success(`Offer sent to ${offer.candidateName}`, {
              description: 'They can accept or decline it from their portal.',
            }),
          onError: () => toast.error(`Couldn't send the offer to ${offer.candidateName}`),
        },
      ),
  }
}

export function useWithdrawOffer() {
  const update = useUpdateOffer()
  return {
    ...update,
    mutate: (offer: Offer) => {
      if (
        offer.status === 'Declined' ||
        offer.status === 'Expired' ||
        offer.status === 'Withdrawn'
      )
        return
      update.mutate({ id: offer.id, patch: { status: 'Withdrawn' } })
    },
  }
}
