import type { MembershipStatus } from '@/features/admin/membership/api'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export const COMPANY_PLANS = ['Starter', 'Growth', 'Enterprise'] as const
export type CompanyPlan = (typeof COMPANY_PLANS)[number]

/**
 * `Pending` is where every self-registration now starts. It is not a
 * cosmetic label: a pending company cannot publish a job, and its jobs are
 * absent from the public board, the job detail page and the facet counts.
 * Before it existed, `status` was recorded and never once checked.
 */
export const COMPANY_STATUSES = ['Pending', 'Active', 'Suspended'] as const
export type CompanyStatus = (typeof COMPANY_STATUSES)[number]

export type Company = {
  id: string
  companyName: string
  /** Path segment under the public careers domain, e.g. /c/<slug>. */
  careersSlug: string
  website: string
  headquarters: string
  supportEmail: string
  about: string
  plan: CompanyPlan
  status: CompanyStatus
  createdAt: string
  /** Live count of the company's `STAFF` users, computed server-side — not a
   * stored field, so it can never drift from Settings → Team's own roster. */
  teamSize: number
  /** What the plan allows and how much is used, both computed server-side.
   * The limit is sent rather than mirrored here on purpose: a limit the UI
   * keeps its own copy of is a limit the UI will eventually disagree with
   * the API about, and the disagreement surfaces as an unexplained 403.
   *
   * `limit: null` means unlimited (Enterprise), not "unknown". `seats`
   * counts unaccepted invitations, since those hold their seat. */
  usage: {
    openJobs: PlanUsage
    seats: PlanUsage
  }
  /** Whether the company has paid. A different question from `status`,
   * which is whether a platform operator has approved it — both must pass
   * for the recruiting modules to work. */
  membershipStatus: MembershipStatus
  activePlan: CompanyPlan | null
  requestedPlan: CompanyPlan | null
}

export type PlanUsage = {
  used: number
  limit: number | null
}

/** Shown above the careers slug field so the whole URL is legible. */
export const CAREERS_URL_PREFIX = 'careerhub.io/c/'

// Both enums are zero-translation (no member has a space or hyphen), same as
// `JobStatus` — no `createEnumMap` needed at this boundary.
export type UpdateCompanyInput = Partial<
  Pick<
    Company,
    'companyName' | 'careersSlug' | 'website' | 'headquarters' | 'supportEmail' | 'about' | 'plan' | 'status'
  >
>

const companiesKey = ['companies'] as const
const companyKey = (id: string) => ['companies', id] as const

/**
 * `PLATFORM_OPERATOR`-only — the backend rejects this for any `STAFF`
 * caller (`CompaniesController.list`), so every call site is already under
 * `/platform/*`, itself reachable only by an operator session. `enabled`
 * exists for `AdminLayout`, the one place this is called from a route that
 * *isn't* operator-only.
 */
export type CompanyPage = {
  items: Company[]
  total: number
  page: number
  pageSize: number
}

/** Matches the API's ceiling. */
export const MAX_COMPANY_PAGE_SIZE = 100

/**
 * The paginated list, for the Platform Admin companies screen.
 *
 * `placeholderData` keeps the previous page on screen while the next one
 * loads, so paging does not flash an empty table.
 */
export type CompaniesPageParams = {
  q?: string
  /** Platform approval. '' means no filter. */
  status?: CompanyStatus | ''
  plan?: CompanyPlan | ''
  /** Matched against the **derived** status server-side, so this agrees
   * with the badge in the row rather than with the stored column. */
  membershipStatus?: MembershipStatus | ''
  page?: number
  pageSize?: number
}

export function useCompaniesPage(params: CompaniesPageParams) {
  const {
    q = '',
    status = '',
    plan = '',
    membershipStatus = '',
    page = 1,
    pageSize = 25,
  } = params
  return useQuery({
    queryKey: [...companiesKey, { q, status, plan, membershipStatus, page, pageSize }] as const,
    queryFn: () => {
      const search = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (q.trim()) search.set('q', q.trim())
      if (status) search.set('status', status)
      if (plan) search.set('plan', plan)
      if (membershipStatus) search.set('membershipStatus', membershipStatus)
      return apiFetch<CompanyPage>(`/companies?${search.toString()}`)
    },
    placeholderData: (previous) => previous,
  })
}

/**
 * Every company as a flat array — what the operator's company switcher, the
 * platform dashboard and the layout's fallback all want.
 *
 * **Capped at one page.** Beyond `MAX_COMPANY_PAGE_SIZE` tenants the
 * switcher and the dashboard see only the newest hundred. That is a real
 * limit, not an oversight: fixing it properly means a searchable switcher
 * and server-side dashboard aggregates, which is more than this change
 * should carry. The paginated list above is the screen that has to scale
 * first, and it does.
 */
export function useCompanies(enabled = true) {
  return useQuery({
    queryKey: [...companiesKey, 'all'] as const,
    queryFn: () =>
      apiFetch<CompanyPage>(`/companies?pageSize=${MAX_COMPANY_PAGE_SIZE}`).then(
        (page) => page.items,
      ),
    enabled,
  })
}

export function useCompany(id: string) {
  return useQuery({
    queryKey: companyKey(id),
    queryFn: () => apiFetch<Company>(`/companies/${id}`),
    enabled: id !== '',
  })
}

export function useUpdateCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateCompanyInput }) =>
      apiFetch<Company>(`/companies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: (company) => {
      queryClient.invalidateQueries({ queryKey: companyKey(company.id) })
      queryClient.invalidateQueries({ queryKey: companiesKey })
    },
  })
}
