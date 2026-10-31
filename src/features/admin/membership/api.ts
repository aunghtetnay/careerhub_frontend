import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { useAuth } from '@/lib/auth-context'
import type { CompanyPlan } from '@/features/admin/companies/api'

/**
 * Four states, not a boolean. `NEVER_MEMBER` and `EXPIRED` both mean "no
 * access right now" and need completely different screens — one is an
 * invitation, the other a renewal — and showing a former customer a
 * first-time pitch is the kind of thing people notice.
 */
export const MEMBERSHIP_STATUSES = ['NEVER_MEMBER', 'PENDING', 'ACTIVE', 'EXPIRED'] as const
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number]

export type MembershipPlan = {
  id: CompanyPlan
  name: string
  description: string
  /** Null means "talk to us" rather than free. */
  price: number | null
  currency: string
  billingPeriod: string | null
  features: string[]
  recommended?: boolean
}

export type Membership = {
  status: MembershipStatus
  /** True once the company has ever been activated. The single flag that
   * separates a renewal from a first sale. */
  hasBeenMember: boolean
  activePlan: CompanyPlan | null
  requestedPlan: CompanyPlan | null
  requestedAt: string | null
  activatedAt: string | null
  expiresAt: string | null
  /** Whether the recruiting modules are usable. Derived server-side so the
   * client never re-implements the state machine — and so an expiry that
   * lapses between page loads is respected without anything having to run. */
  canAccessPlatform: boolean
}

export const membershipKey = ['membership'] as const

/**
 * The source of truth for everything gated.
 *
 * Deliberately **not** cached in `localStorage` and not read from the JWT:
 * a membership is activated and expired offline by sales, and a stale copy
 * would either lock out a customer who has just paid or keep one in who has
 * just lapsed. `staleTime: 0` so a window regaining focus re-checks.
 */
export function useMembership(enabled = true) {
  return useQuery({
    queryKey: membershipKey,
    queryFn: () => apiFetch<Membership>('/membership'),
    enabled,
    staleTime: 0,
  })
}

/**
 * The one place that answers "can this session use the recruiting modules".
 *
 * Mirrors `ActiveMembershipGuard` exactly, including the part that bit:
 * **a `PLATFORM_OPERATOR` bypasses the gate.** They are Career Hub staff
 * looking at a tenant, not a tenant, and `GET /membership` without a
 * `companyId` is a 400 for them — which, read as "no membership", hid every
 * module in the sidebar and left the shell looking empty.
 *
 * Every gating decision in the admin shell goes through this, so the client
 * cannot disagree with the server about who is let in.
 */
export function usePlatformAccess() {
  const { user } = useAuth()
  const isStaff = user?.type === 'STAFF'
  const query = useMembership(isStaff)

  return {
    hasAccess: isStaff ? (query.data?.canAccessPlatform ?? false) : true,
    /** True only while a *staff* session is still waiting. An operator is
     * never waiting, because nothing is fetched for them. */
    isLoading: isStaff && query.isLoading,
    /** Undefined for an operator — there is no "their" membership. */
    membership: isStaff ? query.data : undefined,
  }
}

export function useMembershipPlans() {
  return useQuery({
    queryKey: ['membership-plans'] as const,
    queryFn: () => apiFetch<MembershipPlan[]>('/membership/plans'),
    // Prices change rarely; no reason to refetch this on every mount.
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Asks for a plan. Does not activate anything — sales processes it offline,
 * and the screen must not imply otherwise.
 *
 * The API rejects a duplicate with 409 whatever causes it (double-click,
 * replayed POST, second tab), so the client's job is only to show the result
 * and refetch; it is not the thing preventing duplicates.
 */
export function useRequestMembership() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (plan: CompanyPlan) =>
      apiFetch<Membership>('/membership/request', {
        method: 'POST',
        body: JSON.stringify({ plan }),
      }),
    onSuccess: (membership) => {
      queryClient.setQueryData(membershipKey, membership)
    },
    onSettled: () => {
      // Even on a 409 — the server's state is what matters, and a conflict
      // usually means another tab already succeeded.
      queryClient.invalidateQueries({ queryKey: membershipKey })
    },
  })
}

/* -------------------------------------------------------------------------- */
/* Platform Admin — offline activation                                         */
/* -------------------------------------------------------------------------- */

export type MembershipRequestRow = {
  id: string
  plan: CompanyPlan
  status: 'PENDING' | 'APPROVED' | 'DECLINED'
  requestedByName: string
  requestedByEmail: string
  decidedAt: string | null
  decisionNote: string | null
  createdAt: string
}

const companyMembershipKey = (companyId: string) => ['membership', companyId] as const

/** A platform operator reading one tenant's membership. The company-scoped
 * sibling of `useMembership`, which always reads the caller's own. */
export function useCompanyMembership(companyId: string) {
  return useQuery({
    queryKey: companyMembershipKey(companyId),
    queryFn: () =>
      apiFetch<Membership>(`/membership?companyId=${encodeURIComponent(companyId)}`),
    enabled: companyId !== '',
  })
}

export function useMembershipRequests(companyId: string) {
  return useQuery({
    queryKey: ['membership-requests', companyId] as const,
    queryFn: () => apiFetch<MembershipRequestRow[]>(`/membership/${companyId}/requests`),
    enabled: companyId !== '',
  })
}

export type ActivateInput = {
  plan?: CompanyPlan
  /** ISO date. Omitted for an open-ended membership. */
  expiresAt?: string
  note?: string
}

/**
 * The offline activation, from the one place an operator would look for it.
 *
 * This existed as an API with nothing calling it, which meant the only
 * button on this page was "Approve company" — a different gate — and
 * approving there left the company's membership still pending with no way
 * to finish the job.
 */
export function useActivateMembership(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ActivateInput) =>
      apiFetch<Membership>(`/membership/${companyId}/activate`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (membership) => {
      queryClient.setQueryData(companyMembershipKey(companyId), membership)
      queryClient.invalidateQueries({ queryKey: ['membership-requests', companyId] })
      // The plan governs the enforced quotas, so the company row changed too.
      queryClient.invalidateQueries({ queryKey: ['companies'] })
      queryClient.invalidateQueries({ queryKey: ['company', companyId] })
    },
  })
}

export function useExpireMembership(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<Membership>(`/membership/${companyId}/expire`, { method: 'POST' }),
    onSuccess: (membership) => {
      queryClient.setQueryData(companyMembershipKey(companyId), membership)
      queryClient.invalidateQueries({ queryKey: ['companies'] })
      queryClient.invalidateQueries({ queryKey: ['company', companyId] })
    },
  })
}
