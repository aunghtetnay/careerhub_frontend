/**
 * Selectors only, no mock data of its own — same rule
 * `admin/dashboard/data/dashboard.ts` set: a stat tile and the screen it
 * links to can never disagree, because they're the same read. `companies`
 * is passed in rather than imported — a real, already-fetched array
 * (`useCompanies`), the same "becomes a function parameter" shift every
 * other cross-feature consumer went through once its data stopped being a
 * synchronous global array.
 *
 * **Open-job counts come from each company's own `usage.openJobs.used`**,
 * which `GET /companies` already computes server-side. They used to come
 * from `useJobsForCompanies`, which fires one HTTP request per company and
 * downloads every job on the platform to count the open ones — fifty
 * companies meant fifty requests before this screen could render a single
 * number it already had.
 */

import type { Company } from '@/features/admin/companies/api'

export type PlatformSummary = {
  totalCompanies: number
  activeCompanies: number
  suspendedCompanies: number
  openJobs: number
  /** Sum of each company's real `teamSize` (a live `STAFF`-user count, not a
   * stored field — see that field's own note in `companies/api.ts`). */
  headcount: number
  /** Companies whose `createdAt` falls in the same calendar month as `now`. */
  newThisMonth: number
}

export function summarisePlatform(now: Date, companies: Company[]): PlatformSummary {
  const active = companies.filter((company) => company.status === 'Active')
  const suspended = companies.filter((company) => company.status === 'Suspended')
  const newThisMonth = companies.filter((company) => {
    const createdAt = new Date(company.createdAt)
    return (
      createdAt.getFullYear() === now.getFullYear() &&
      createdAt.getMonth() === now.getMonth()
    )
  })

  return {
    totalCompanies: companies.length,
    activeCompanies: active.length,
    suspendedCompanies: suspended.length,
    openJobs: companies.reduce((sum, company) => sum + company.usage.openJobs.used, 0),
    headcount: companies.reduce((sum, company) => sum + company.teamSize, 0),
    newThisMonth: newThisMonth.length,
  }
}

export type CompanyOpenJobs = {
  company: Company
  openJobs: number
  /** Share of platform-wide open jobs this company accounts for, 0–1. */
  share: number
}

/** Every company, sorted by open-job count descending. The count is the
 * company's own `usage.openJobs.used`, the same figure the plan-limit gate
 * enforces against, so this bar cannot drift from what the company is
 * actually allowed to publish. */
export function openJobsByCompany(companies: Company[]): CompanyOpenJobs[] {
  const counts = companies.map((company) => ({
    company,
    openJobs: company.usage.openJobs.used,
  }))

  const total = counts.reduce((sum, row) => sum + row.openJobs, 0)

  return counts
    .map((row) => ({
      ...row,
      share: total === 0 ? 0 : row.openJobs / total,
    }))
    .sort((a, b) => b.openJobs - a.openJobs)
}

/** Why a company is in the operator's queue, most urgent first. */
export type AttentionReason =
  | 'AWAITING_APPROVAL'
  | 'MEMBERSHIP_REQUESTED'
  | 'SUSPENDED'
  | 'MEMBERSHIP_EXPIRED'

export type AttentionItem = {
  company: Company
  reason: AttentionReason
  detail: string
}

/**
 * Ordered by how much a person is waiting on the operator, not by severity.
 *
 * The first two are someone blocked right now: a company that registered
 * and cannot publish until it is approved, and one that has asked to buy
 * and cannot work until sales processes it. Those are the queue. Suspended
 * and expired are states to be aware of — nobody is waiting on a click.
 */
const REASON_ORDER: AttentionReason[] = [
  'AWAITING_APPROVAL',
  'MEMBERSHIP_REQUESTED',
  'SUSPENDED',
  'MEMBERSHIP_EXPIRED',
]

/**
 * Everything on the platform that wants an operator to do something.
 *
 * This used to be suspended companies alone, which is the rarest of the
 * four states and the only one nobody is waiting on — so in normal running
 * the panel was permanently empty and read as broken. The two cases that
 * actually block a customer, approval and a membership request, were not
 * surfaced anywhere on this screen at all.
 *
 * One row per company: a company that is both suspended and expired is one
 * thing to look at, and listing it twice would overstate the queue.
 */
export function companiesNeedingAttention(companies: Company[]): AttentionItem[] {
  const items = companies.flatMap<AttentionItem>((company) => {
    if (company.status === 'Pending') {
      return [
        {
          company,
          reason: 'AWAITING_APPROVAL',
          detail: 'Registered and waiting to be approved — cannot publish jobs yet',
        },
      ]
    }
    if (company.status === 'Suspended') {
      return [
        { company, reason: 'SUSPENDED', detail: 'Suspended — their team is locked out' },
      ]
    }
    if (company.membershipStatus === 'PENDING') {
      return [
        {
          company,
          reason: 'MEMBERSHIP_REQUESTED',
          detail: `Asked for the ${company.requestedPlan ?? company.plan} plan — waiting on activation`,
        },
      ]
    }
    if (company.membershipStatus === 'EXPIRED') {
      return [
        {
          company,
          reason: 'MEMBERSHIP_EXPIRED',
          detail: 'Membership has lapsed — the recruiting modules are closed to them',
        },
      ]
    }
    return []
  })

  return items.sort(
    (a, b) => REASON_ORDER.indexOf(a.reason) - REASON_ORDER.indexOf(b.reason),
  )
}
