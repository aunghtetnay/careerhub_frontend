/**
 * Real API module for the public marketing site (home page + `/jobs`) —
 * backed by the no-auth `GET /public/jobs` endpoints (`api/src/jobs/
 * public-jobs.controller.ts`): a filtered, paginated list, one job by id,
 * and facets (filter options + headline counts over every open job). `PublicJob`/`toJobCardData` here are also reused directly by the
 * seeker portal (`features/seeker/jobs-page.tsx` and friends) — one real
 * dataset, not a separate copy.
 *
 * `category` (the old fixed 6-value taxonomy) has no real backend
 * equivalent — the closest concept is `department`, open-ended free text a
 * company sets per job. Rather than add a new fixed enum, category tiles and
 * filters are built from whatever department values actually exist in the
 * real data. `experienceLevel` and salary have no real equivalent at all and
 * were dropped from the public site entirely (mock-only decoration, no
 * backend concept).
 */

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'
import { daysBetween, parseLocal } from '@/lib/utils'
import type { EmploymentType, JobQuestion, WorkMode } from '@/features/admin/jobs/api'
import type { JobCardData } from '@/components/job-card'

/** The shared card surface — category tiles, job cards, the job detail
 * header, how-it-works steps, the employers page. Was five pastel gradients
 * (orange/emerald/violet/sky/rose) cycled by index; now one neutral tone, so
 * the whole product reads as one professional system rather than a candy
 * box. Kept as a (one-entry) array so every `GRADIENT_TONES[i % length]`
 * call site keeps working unchanged; the gradient classes they add collapse
 * to a flat colour since both stops are the same. */
export const GRADIENT_TONES = [
  {
    // Same off-white surface as `JobCard`, so tiles and cards are one family.
    card: 'border border-neutral-200 from-neutral-50 to-neutral-50 dark:border-border dark:from-card dark:to-card',
    accent: 'bg-foreground text-background',
    pill: 'border border-border bg-white text-muted-foreground dark:bg-muted/60',
  },
] as const

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'] as const

/** The two fixed entries every location dropdown starts with — "Any
 * location" is the "no filter" sentinel, "Remote" is a shortcut that matches
 * any location whose text contains "remote" (see `jobs-page.tsx`'s filter —
 * real remote postings are location strings like "Remote — APAC", so a plain
 * substring match already catches them without special-casing `workMode`).
 * Real, specific locations (below) come from the data itself now — this used
 * to be a hardcoded list of US cities that never matched any actual posting
 * once real data replaced the mock. */
export const SEARCH_LOCATIONS = ['Any location', 'Remote'] as const

export const SEARCH_JOB_TYPES = ['Any type', ...EMPLOYMENT_TYPES] as const

export const WORK_MODES = ['Remote', 'Hybrid', 'On-site'] as const

export type PublicJob = {
  id: string
  companyId: string
  companyName: string
  title: string
  department: string
  location: string
  workMode: WorkMode
  employmentType: EmploymentType
  postedAt: string
  tags: string[]
  requirements: string[]
  openings: number
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: SalaryCurrency
  /** ISO date; null = no advertised deadline. */
  closingDate: string | null
  /** Screening questions the apply dialog asks, in order. Empty = apply
   * with just a CV. */
  questions: JobQuestion[]
}

export const SALARY_CURRENCIES = ['MMK', 'USD', 'SGD', 'THB'] as const
export type SalaryCurrency = (typeof SALARY_CURRENCIES)[number]

/** "1,500,000 – 3,000,000 MMK", "From 800,000 MMK", "Up to 5,000,000 MMK", or
 * null when the posting quotes nothing. Duplicated from the admin module's
 * own copy on purpose — each module owns its formatting, the same
 * per-module-owns-its-translation convention the enum maps follow. */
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

/** "Closes in 5 days" / "Closes today" / "Closed" — null when the posting
 * carries no deadline, which is most of them. */
export function formatClosing(closingDate: string | null): string | null {
  if (!closingDate) return null
  const days = daysBetween(new Date(), parseLocal(closingDate.slice(0, 10)))
  if (days < 0) return 'Closed'
  if (days === 0) return 'Closes today'
  if (days === 1) return 'Closes tomorrow'
  return `Closes in ${days} days`
}

// The API's `WorkMode`/`EmploymentType` enums are SCREAMING_SNAKE on the
// wire, same as `features/admin/jobs/api.ts`'s own maps — translated
// independently here since this module has its own fetch boundary, the same
// per-module-owns-its-translation convention every other `api.ts` follows.
export const workModeMap = createEnumMap<string, WorkMode>([
  ['REMOTE', 'Remote'],
  ['HYBRID', 'Hybrid'],
  ['ON_SITE', 'On-site'],
])

export const employmentTypeMap = createEnumMap<string, EmploymentType>([
  ['FULL_TIME', 'Full-time'],
  ['PART_TIME', 'Part-time'],
  ['CONTRACT', 'Contract'],
  ['INTERNSHIP', 'Internship'],
])

export type WirePublicJob = Omit<PublicJob, 'workMode' | 'employmentType'> & {
  workMode: string
  employmentType: string
}

/** Exported for the seeker portal's recommendations, which return the same
 * public shape plus match fields. */
export function fromWire(job: WirePublicJob): PublicJob {
  return {
    ...job,
    workMode: workModeMap.toFe(job.workMode),
    employmentType: employmentTypeMap.toFe(job.employmentType),
  }
}

export const POSTED_WITHIN_OPTIONS = [
  { value: 'any', label: 'Any time' },
  { value: '1d', label: 'Past 24 hours' },
  { value: '7d', label: 'Past 7 days' },
  { value: '30d', label: 'Past 30 days' },
] as const
export type PostedWithin = (typeof POSTED_WITHIN_OPTIONS)[number]['value']

export const JOB_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
] as const
export type JobSort = (typeof JOB_SORTS)[number]['value']

export const DEFAULT_PAGE_SIZE = 10

/** The `JobFilters` panel's state — shared by `/jobs` and `/portal/jobs`. */
export type JobFiltersState = {
  categories: string[]
  types: EmploymentType[]
  modes: WorkMode[]
  postedWithin: PostedWithin
}

export const EMPTY_JOB_FILTERS: JobFiltersState = {
  categories: [],
  types: [],
  modes: [],
  postedWithin: 'any',
}

export function activeFilterCount(state: JobFiltersState): number {
  return (
    state.categories.length +
    state.types.length +
    state.modes.length +
    (state.postedWithin === 'any' ? 0 : 1)
  )
}


/** Everything the board can filter on, in FE vocabulary. Translated to the
 * API's query string (enum identifiers, repeated params) by `toSearch`. */
export type PublicJobQuery = {
  q?: string
  location?: string
  categories?: string[]
  types?: EmploymentType[]
  modes?: WorkMode[]
  postedWithin?: PostedWithin
  sort?: JobSort
  page?: number
  pageSize?: number
}

export type PublicJobPage = {
  items: PublicJob[]
  total: number
  page: number
  pageSize: number
}

export type Facet = { value: string; count: number }

export type PublicJobFacets = {
  total: number
  companyCount: number
  companyNames: string[]
  categories: Facet[]
  locations: Facet[]
}

function toSearch(query: PublicJobQuery): string {
  const params = new URLSearchParams()
  if (query.q?.trim()) params.set('q', query.q.trim())
  if (query.location?.trim()) params.set('location', query.location.trim())
  query.categories?.forEach((category) => params.append('categories', category))
  query.types?.forEach((type) => params.append('types', employmentTypeMap.toWire(type)))
  query.modes?.forEach((mode) => params.append('modes', workModeMap.toWire(mode)))
  if (query.postedWithin && query.postedWithin !== 'any') params.set('postedWithin', query.postedWithin)
  if (query.sort && query.sort !== 'newest') params.set('sort', query.sort)
  params.set('page', String(query.page ?? 1))
  params.set('pageSize', String(query.pageSize ?? DEFAULT_PAGE_SIZE))
  return params.toString()
}

const publicJobsKey = ['public-jobs'] as const

/**
 * One page of the board, filtered **server-side** — the API never sends more
 * than `pageSize` jobs however many are posted. `keepPreviousData` holds the
 * last page on screen while the next filter/page loads, so the list doesn't
 * flash to a skeleton on every checkbox click.
 */
export function usePublicJobsPage(query: PublicJobQuery) {
  return useQuery({
    queryKey: [...publicJobsKey, 'page', query],
    queryFn: async (): Promise<PublicJobPage> => {
      const page = await apiFetch<Omit<PublicJobPage, 'items'> & { items: WirePublicJob[] }>(
        `/public/jobs?${toSearch(query)}`,
      )
      return { ...page, items: page.items.map(fromWire) }
    },
    placeholderData: keepPreviousData,
  })
}

/** One open job for its detail page — a closed/draft one is a 404. */
export function usePublicJob(id: string | undefined) {
  return useQuery({
    queryKey: [...publicJobsKey, 'one', id],
    queryFn: async () => fromWire(await apiFetch<WirePublicJob>(`/public/jobs/${id}`)),
    enabled: !!id,
  })
}

/** Filter options and headline numbers, counted over every open job. */
export function usePublicJobFacets() {
  return useQuery({
    queryKey: [...publicJobsKey, 'facets'],
    queryFn: () => apiFetch<PublicJobFacets>('/public/jobs/facets'),
    staleTime: 60_000,
  })
}

export function formatPostedLabel(postedAt: string): string {
  const days = daysBetween(parseLocal(postedAt), new Date())
  if (days <= 0) return 'Today'
  if (days === 1) return '1 day ago'
  if (days < 14) return `${days} days ago`
  return `${Math.round(days / 7)} weeks ago`
}

/** Pills shown on a job card — no separate "tags" field to keep in sync. */
export function jobTags(job: PublicJob): string[] {
  return [job.department, job.employmentType, job.workMode]
}

/** Maps a real `PublicJob` to `JobCard`'s decoupled prop shape — shared by
 * both marketing and the seeker portal. */
export function toJobCardData(job: PublicJob): JobCardData {
  return {
    id: job.id,
    companyName: job.companyName,
    title: job.title,
    tags: jobTags(job),
    requirements: job.requirements,
    location: job.location,
    postedLabel: formatPostedLabel(job.postedAt),
    salaryLabel: formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency),
    closingLabel: formatClosing(job.closingDate),
  }
}

/** `SEARCH_LOCATIONS`' two fixed entries, plus every distinct real location
 * actually posted — "remote" ones are left out since the "Remote" shortcut
 * already covers them via substring match, so they'd otherwise show up
 * twice (once as "Remote", once as their own "Remote — APAC"-style entry). */
export function locationOptions(locations: Facet[]): string[] {
  const real = locations
    .map((facet) => facet.value)
    .filter((location) => !location.toLowerCase().includes('remote'))
  return [...SEARCH_LOCATIONS, ...real]
}
