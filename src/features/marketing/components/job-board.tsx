import { useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bookmark, Briefcase, Search, Sparkles } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { JobCard } from '@/components/job-card'
import { Pagination } from '@/components/pagination'
import { useSaveJob, useSavedJobIds, useSavedJobs, useUnsaveJob } from '@/features/seeker/data/api'
import {
  RECOMMENDED_PAGE_SIZE,
  useJobMatches,
  useRecommendedJobs,
} from '@/features/seeker/data/preferences'
import type { EmploymentType, WorkMode } from '@/features/admin/jobs/api'
import { useAuth } from '@/lib/auth-context'
import { JobFilters } from './job-filters'
import {
  DEFAULT_PAGE_SIZE,
  EMPLOYMENT_TYPES,
  activeFilterCount,
  type JobFiltersState,
  JOB_SORTS,
  POSTED_WITHIN_OPTIONS,
  SEARCH_LOCATIONS,
  WORK_MODES,
  locationOptions,
  toJobCardData,
  usePublicJobFacets,
  usePublicJobsPage,
  type JobSort,
  type PostedWithin,
} from '../data/jobs'

type Tab = 'all' | 'recommended' | 'saved'

const oneOf = <T extends string>(options: readonly T[], value: string | null): value is T =>
  value !== null && (options as readonly string[]).includes(value)

/** The URL is the single source of truth for every filter, so a filtered
 * board is shareable/bookmarkable and Back undoes the last change. The home
 * page's hero search, popular-search pills, and category tiles all link in
 * with these same params (`q`, `location`, `category`, `type`). */
function readFilters(params: URLSearchParams): JobFiltersState {
  const posted = params.get('posted')
  return {
    categories: params.getAll('category'),
    types: params.getAll('type').filter((t): t is EmploymentType => oneOf(EMPLOYMENT_TYPES, t)),
    modes: params.getAll('mode').filter((m): m is WorkMode => oneOf(WORK_MODES, m)),
    postedWithin: oneOf(
      POSTED_WITHIN_OPTIONS.map((option) => option.value),
      posted,
    )
      ? (posted as PostedWithin)
      : 'any',
  }
}

const pageParam = (params: URLSearchParams, key: string) =>
  Math.max(1, Number.parseInt(params.get(key) ?? '1', 10) || 1)

/**
 * The job board — one component behind both `/jobs` (`variant="public"`)
 * and `/portal/jobs` (`variant="portal"`), so the two can never look or
 * behave differently again (they had drifted into two layouts).
 *
 * Search, filters, sort and paging all happen **server-side**
 * (`GET /public/jobs`) and live in the URL. A signed-in candidate also gets
 * tabs: **All jobs** (matching cards badged with their %), **Recommended for
 * you** (AI-ranked against their position and preferences, paged
 * server-side — it used to be a strip above the list, which stopped scaling
 * once there were many matches), and on the portal **Saved**. A visitor sees
 * no tabs and no badges — exactly the plain board.
 */
export function JobBoard({ variant }: { variant: 'public' | 'portal' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const resultsRef = useRef<HTMLDivElement>(null)

  const { user } = useAuth()
  const isCandidate = user?.type === 'CANDIDATE'
  const savedJobIds = useSavedJobIds(isCandidate)
  const saveJob = useSaveJob()
  const unsaveJob = useUnsaveJob()
  const matches = useJobMatches(isCandidate)
  // Page 1 of recommendations — shared with `useJobMatches`, so this is the
  // same request, used here for the tab's count and the default tab.
  const { data: recommendations, isLoading: recommendationsLoading } =
    useRecommendedJobs(isCandidate)
  const { data: saved = [] } = useSavedJobs(isCandidate && variant === 'portal')

  const q = searchParams.get('q') ?? ''
  const location = searchParams.get('location') ?? SEARCH_LOCATIONS[0]
  const filters = readFilters(searchParams)
  const sortParam = searchParams.get('sort')
  const sort: JobSort = oneOf(
    JOB_SORTS.map((option) => option.value),
    sortParam,
  )
    ? (sortParam as JobSort)
    : 'newest'
  const page = pageParam(searchParams, 'page')

  const tabs: Tab[] = !isCandidate
    ? ['all']
    : variant === 'portal'
      ? ['all', 'recommended', 'saved']
      : ['all', 'recommended']
  const tabParam = searchParams.get('tab')
  // A candidate with matches lands on them — the point of recommendations is
  // to put relevant jobs first. An explicit `?tab=` always wins.
  const tab: Tab = oneOf(tabs, tabParam)
    ? tabParam
    : isCandidate && (recommendations?.total ?? 0) > 0
      ? 'recommended'
      : 'all'
  const waitingForDefaultTab = isCandidate && tabParam === null && recommendationsLoading

  /** Every change resets to page 1 unless it *is* a page change — page 4 of
   * a narrower result set usually doesn't exist. `replace` for keystrokes,
   * a history push for clicks. */
  function update(
    mutate: (next: URLSearchParams) => void,
    options: { replace?: boolean; keepPage?: boolean } = {},
  ) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (!options.keepPage) next.delete('page')
        mutate(next)
        return next
      },
      { replace: options.replace },
    )
  }

  function setFilters(next: JobFiltersState) {
    update((params) => {
      for (const key of ['category', 'type', 'mode', 'posted']) params.delete(key)
      next.categories.forEach((value) => params.append('category', value))
      next.types.forEach((value) => params.append('type', value))
      next.modes.forEach((value) => params.append('mode', value))
      if (next.postedWithin !== 'any') params.set('posted', next.postedWithin)
      // Searching or filtering is browsing everything.
      params.delete('tab')
      if (isCandidate) params.set('tab', 'all')
    })
  }

  function setPageFor(key: string, nextPage: number) {
    update((params) => params.set(key, String(nextPage)), { keepPage: true })
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function setTab(next: Tab) {
    update(
      (params) => {
        params.set('tab', next)
        params.delete('rpage')
        params.delete('spage')
      },
      { keepPage: true },
    )
  }

  function clearAll() {
    setSearchText('')
    setSearchParams(isCandidate ? new URLSearchParams({ tab: 'all' }) : new URLSearchParams())
  }

  function toggleSave(jobId: string) {
    if (savedJobIds.has(jobId)) unsaveJob.mutate(jobId)
    else saveJob.mutate(jobId)
  }

  const saveProps = (jobId: string) =>
    isCandidate ? { saved: savedJobIds.has(jobId), onToggleSave: () => toggleSave(jobId) } : {}

  // The text box is local state so typing stays instant; it's committed to
  // the URL (and so the query) after a short pause, or at once on Search.
  const [searchText, setSearchText] = useState(q)
  // Back/forward (or a link) can change `q` under us — adopt it, unless it's
  // just our own debounced commit of what's already typed.
  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    setSyncedQ(q)
    if (q !== searchText.trim()) setSearchText(q)
  }
  // The location dropdown is staged beside the text box and committed with
  // it, rather than firing a fetch the moment it changes.
  const [locationDraft, setLocationDraft] = useState(location)
  const [syncedLocation, setSyncedLocation] = useState(location)
  if (location !== syncedLocation) {
    setSyncedLocation(location)
    if (location !== locationDraft) setLocationDraft(location)
  }

  /** Commits the whole search bar — text and location together. Deliberately
   * NOT debounced-on-keystroke: the board used to refetch ~350ms after every
   * character and again on every dropdown change, so a half-typed word threw
   * away results mid-read and the Search button appeared decorative. The
   * left-hand filter panel is unchanged and still applies on click; it is a
   * refinement of a result set, not a query being composed. */
  function submitSearch() {
    update((params) => {
      if (searchText.trim()) params.set('q', searchText.trim())
      else params.delete('q')
      if (locationDraft === SEARCH_LOCATIONS[0]) params.delete('location')
      else params.set('location', locationDraft)
      if (isCandidate) params.set('tab', 'all')
    })
  }

  const { data: facets } = usePublicJobFacets()
  const locations = locationOptions(facets?.locations ?? [])

  const { data, isLoading, isError, isPlaceholderData } = usePublicJobsPage({
    q,
    location: location === SEARCH_LOCATIONS[0] ? '' : location,
    ...filters,
    sort,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  })
  const total = data?.total ?? 0
  const results = data?.items ?? []
  const firstShown = total === 0 ? 0 : (page - 1) * DEFAULT_PAGE_SIZE + 1
  const lastShown = Math.min(page * DEFAULT_PAGE_SIZE, total)
  const hasAnyFilter = q !== '' || location !== SEARCH_LOCATIONS[0] || activeFilterCount(filters) > 0

  const hero = (
    <section
      className={cn(
        'relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white',
        variant === 'portal' && 'rounded-2xl',
      )}
    >
      <div
        className={cn(
          'relative mx-auto w-full',
          variant === 'public' ? 'max-w-6xl px-4 py-10 sm:px-6 sm:py-14' : 'px-5 py-8 sm:px-8',
        )}
      >
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {variant === 'public' ? 'Find your next role' : 'Jobs'}
        </h1>
        <p className="pt-1.5 text-[13px] text-white/70">
          {data
            ? `${total.toLocaleString()} open role${total === 1 ? '' : 's'} ${hasAnyFilter ? 'match your search' : 'right now'}.`
            : 'Loading open roles…'}
        </p>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            submitSearch()
          }}
          className="mt-5 flex max-w-3xl flex-col gap-2 rounded-xl bg-white p-2 sm:flex-row sm:items-center"
        >
          <div className="flex flex-1 items-center gap-2 rounded-lg px-3 py-1.5">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Job title, company or category"
              aria-label="Search jobs"
              className="border-0 bg-transparent p-0 text-[13px] text-neutral-900 shadow-none focus-visible:ring-0"
            />
          </div>

          <Select value={locationDraft} onValueChange={setLocationDraft}>
            <SelectTrigger
              aria-label="Location"
              className="w-full border border-neutral-200 bg-neutral-100 text-[13px] font-medium text-neutral-900 shadow-none hover:bg-neutral-200 sm:w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(locations.includes(location) ? locations : [...locations, location]).map((option) => (
                <SelectItem key={option} value={option} className="text-[13px]">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* No employment-type dropdown here: the left-hand panel already
              owns work type, and two controls for one filter meant the top
              one silently collapsed a multi-select down to a single value. */}

          <Button type="submit" size="lg" className="text-[13px]">
            Search
          </Button>
        </form>
      </div>
    </section>
  )

  const tabCounts: Record<Tab, number | undefined> = {
    all: data ? total : undefined,
    recommended: recommendations?.total,
    saved: variant === 'portal' ? saved.length : undefined,
  }
  const tabLabels: Record<Tab, { label: string; icon: ReactNode }> = {
    all: { label: 'All jobs', icon: <Briefcase aria-hidden className="size-4" /> },
    recommended: {
      label: 'Recommended for you',
      icon: <Sparkles aria-hidden className="size-4 text-violet-500" />,
    },
    saved: { label: 'Saved', icon: <Bookmark aria-hidden className="size-4" /> },
  }

  const allJobs = (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <aside className="lg:sticky lg:top-20 lg:w-72 lg:shrink-0">
        <JobFilters state={filters} onChange={setFilters} categoryOptions={facets?.categories ?? []} />
      </aside>

      <div className="min-w-0 flex-1">
        {isLoading ? (
          <ListSkeleton />
        ) : isError ? (
          <p className="text-[13px] text-destructive">Couldn't load open roles. Try reloading the page.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <p className="text-[13px] text-muted-foreground" aria-live="polite">
                {total === 0
                  ? 'No roles found'
                  : `Showing ${firstShown}–${lastShown} of ${total.toLocaleString()} role${total === 1 ? '' : 's'}`}
              </p>
              <Select
                value={sort}
                onValueChange={(value) =>
                  update((params) => {
                    if (value === 'newest') params.delete('sort')
                    else params.set('sort', value)
                  })
                }
              >
                <SelectTrigger aria-label="Sort jobs" size="sm" className="w-40 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {JOB_SORTS.map((option) => (
                    <SelectItem key={option.value} value={option.value} className="text-[13px]">
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {results.length === 0 ? (
              <EmptyState message="No roles match these filters.">
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-[13px] font-medium underline underline-offset-4"
                >
                  Clear everything
                </button>
              </EmptyState>
            ) : (
              <div
                className="flex flex-col gap-4 transition-opacity"
                style={{ opacity: isPlaceholderData ? 0.6 : 1 }}
              >
                {results.map((job) => (
                  <JobCard
                    key={job.id}
                    job={toJobCardData(job)}
                    layout="row"
                    href={`/jobs/${job.id}`}
                    match={matches.get(job.id)}
                    {...saveProps(job.id)}
                  />
                ))}
              </div>
            )}

            <Pagination
              className="pt-6"
              page={page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={total}
              onPageChange={(next) => setPageFor('page', next)}
            />
          </>
        )}
      </div>
    </div>
  )

  return (
    <>
      {variant === 'public' ? hero : <div className="pb-6">{hero}</div>}

      <div className={cn(variant === 'public' && 'mx-auto w-full max-w-6xl px-4 py-8 sm:px-6')}>
        {tabs.length > 1 && (
          <div role="tablist" aria-label="Job lists" className="mb-6 flex gap-1 overflow-x-auto border-b">
            {tabs.map((option) => {
              const active = !waitingForDefaultTab && tab === option
              const count = tabCounts[option]
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(option)}
                  className={cn(
                    '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors',
                    active
                      ? 'border-foreground text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tabLabels[option].icon}
                  {tabLabels[option].label}
                  {count !== undefined && (
                    <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-semibold text-muted-foreground tabular-nums">
                      {count.toLocaleString()}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div ref={resultsRef} className="scroll-mt-20" role={tabs.length > 1 ? 'tabpanel' : undefined}>
          {waitingForDefaultTab ? (
            <ListSkeleton />
          ) : tab === 'recommended' ? (
            <RecommendedTab
              page={pageParam(searchParams, 'rpage')}
              onPageChange={(next) => setPageFor('rpage', next)}
              saveProps={saveProps}
            />
          ) : tab === 'saved' ? (
            <SavedTab
              page={pageParam(searchParams, 'spage')}
              onPageChange={(next) => setPageFor('spage', next)}
              matches={matches}
              saveProps={saveProps}
            />
          ) : (
            allJobs
          )}
        </div>
      </div>
    </>
  )
}

type SaveProps = (jobId: string) => { saved?: boolean; onToggleSave?: () => void }

function RecommendedTab({
  page,
  onPageChange,
  saveProps,
}: {
  page: number
  onPageChange: (page: number) => void
  saveProps: SaveProps
}) {
  const { data, isLoading, isError, isPlaceholderData } = useRecommendedJobs(
    true,
    page,
    RECOMMENDED_PAGE_SIZE,
  )

  if (isLoading) return <ListSkeleton />
  if (isError || !data) {
    return <p className="text-[13px] text-destructive">Couldn't load your recommendations. Try reloading the page.</p>
  }

  if (data.total === 0) {
    return (
      <EmptyState
        message={
          data.hasPreferences
            ? 'No open roles match your position and preferences right now.'
            : 'Tell us the role you want, and we’ll rank open jobs against it.'
        }
        hint={
          data.hasPreferences
            ? 'Try widening them — more roles, locations, or work modes.'
            : 'Add your position and job preferences on your profile.'
        }
      >
        <Button asChild size="sm" className="gap-1.5 text-[13px]">
          <Link to="/portal/profile#preferences">
            {data.hasPreferences ? 'Edit preferences' : 'Set job preferences'}
            <ArrowRight />
          </Link>
        </Button>
      </EmptyState>
    )
  }

  const first = (page - 1) * RECOMMENDED_PAGE_SIZE + 1
  const last = Math.min(page * RECOMMENDED_PAGE_SIZE, data.total)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground" aria-live="polite">
            Showing {first}–{last} of {data.total} match{data.total === 1 ? '' : 'es'}, best first
          </p>
          <p className="pt-0.5 text-[12px] text-muted-foreground">
            {data.matchedBy === 'ai'
              ? 'Matched by AI to your position and preferences — typos and different job titles included.'
              : 'Matched to your position and preferences.'}
          </p>
        </div>
        <Link
          to="/portal/profile#preferences"
          className="text-[12px] font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Edit preferences
        </Link>
      </div>

      <div
        className="flex flex-col gap-4 transition-opacity"
        style={{ opacity: isPlaceholderData ? 0.6 : 1 }}
      >
        {data.jobs.map((job) => (
          <JobCard
            key={job.id}
            job={toJobCardData(job)}
            layout="row"
            href={`/jobs/${job.id}`}
            match={{ percent: job.matchScore, reasons: job.matchReasons }}
            {...saveProps(job.id)}
          />
        ))}
      </div>

      <Pagination
        className="pt-2"
        page={page}
        pageSize={RECOMMENDED_PAGE_SIZE}
        total={data.total}
        onPageChange={onPageChange}
      />
    </div>
  )
}

/** Saved jobs are few, so they're paged in the browser. */
function SavedTab({
  page,
  onPageChange,
  matches,
  saveProps,
}: {
  page: number
  onPageChange: (page: number) => void
  matches: Map<string, { percent: number; reasons: string[] }>
  saveProps: SaveProps
}) {
  const { data: saved = [], isLoading } = useSavedJobs(true)

  if (isLoading) return <ListSkeleton />
  if (saved.length === 0) {
    return <EmptyState message="Nothing saved yet — bookmark a role to see it here." />
  }

  const shown = saved.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE)
  return (
    <div className="flex flex-col gap-4">
      {shown.map((job) => (
        <JobCard
          key={job.id}
          job={toJobCardData(job)}
          layout="row"
          href={`/jobs/${job.id}`}
          match={matches.get(job.id)}
          {...saveProps(job.id)}
        />
      ))}
      <Pagination
        className="pt-2"
        page={page}
        pageSize={DEFAULT_PAGE_SIZE}
        total={saved.length}
        onPageChange={onPageChange}
      />
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-52 w-full rounded-xl" />
      ))}
    </div>
  )
}

function EmptyState({
  message,
  hint,
  children,
}: {
  message: string
  hint?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
      <p className="text-[13px] font-medium">{message}</p>
      {hint && <p className="-mt-1 text-[12.5px] text-muted-foreground">{hint}</p>}
      {children}
    </div>
  )
}
