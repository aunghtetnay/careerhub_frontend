/**
 * Selectors only, no mock data of its own — same rule
 * `admin/dashboard/data/dashboard.ts` set: a stat tile and the screen it
 * links to can never disagree, because they're the same read. `companies`
 * and `jobs` are both passed in rather than imported — real, already-fetched
 * arrays (`useCompanies`/`useJobsForCompanies`), the same "becomes a
 * function parameter" shift every other cross-feature consumer went through
 * once its data stopped being a synchronous global array.
 */

import type { Company } from '@/features/admin/companies/api'
import type { Job } from '@/features/admin/jobs/api'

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

export function summarisePlatform(now: Date, companies: Company[], jobs: Job[]): PlatformSummary {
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
    openJobs: jobs.filter((job) => job.status === 'Open').length,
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

/** Every company, sorted by open-job count descending — the share bar this
 * feeds reads directly off the same `jobs` data Job Management itself reads
 * (per-company, fanned out — see `useJobsForCompanies`), so it can't drift
 * from what `/admin/jobs` actually shows per company. */
export function openJobsByCompany(companies: Company[], jobs: Job[]): CompanyOpenJobs[] {
  const counts = companies.map((company) => ({
    company,
    openJobs: jobs.filter(
      (job) => job.companyId === company.id && job.status === 'Open',
    ).length,
  }))

  const total = counts.reduce((sum, row) => sum + row.openJobs, 0)

  return counts
    .map((row) => ({
      ...row,
      share: total === 0 ? 0 : row.openJobs / total,
    }))
    .sort((a, b) => b.openJobs - a.openJobs)
}

/** Suspended companies — the one platform-level state that actually needs a
 * human to look at it (their hiring team has no `/admin` access until this
 * is reversed). */
export function suspendedCompanies(companies: Company[]): Company[] {
  return companies.filter((company) => company.status === 'Suspended')
}
