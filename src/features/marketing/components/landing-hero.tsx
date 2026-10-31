import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  SEARCH_JOB_TYPES as JOB_TYPES,
  SEARCH_LOCATIONS as LOCATIONS,
  locationOptions,
  usePublicJobFacets,
} from '../data/jobs'

const POPULAR_SEARCHES = [
  'UI Designer',
  'Product Manager',
  'Data Analyst',
  'Backend Engineer',
]

/** "Candidates hired" stays decorative — a real number would need a new
 * public aggregate-hires endpoint exposing a company-sensitive figure, and
 * the seed data's real count (~22) would read oddly small for a stat
 * banner. "Open roles"/"companies hiring" are real, computed below from the
 * `GET /public/jobs/facets` aggregate the `/jobs` board's filters use
 * (cached, not a second request). */
const CANDIDATES_HIRED_LABEL = '58k+'

/**
 * Full-bleed band, flush against the sticky header — not an inset rounded
 * card. The section itself carries the background edge to edge; only the
 * content inside is constrained to the page's `max-w-6xl`.
 *
 * The background is a deep violet→slate gradient with two soft colour blobs
 * behind the content, not flat black — matches the "colourful, not just dark"
 * direction the rest of the page follows.
 *
 * The search bar actually navigates to `/jobs` with the filters applied —
 * `q`, `location`, `type` — which `JobsPage` reads on load. Not the full
 * faceted toolbar the admin grids use, just enough to hand off a real
 * starting filter rather than a plain link.
 */
export function LandingHero() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState<string>(LOCATIONS[0])
  const [jobType, setJobType] = useState<string>(JOB_TYPES[0])
  const { data: facets } = usePublicJobFacets()
  const locations = locationOptions(facets?.locations ?? [])

  const stats = [
    { value: facets ? facets.total.toLocaleString() : '—', label: 'open roles' },
    {
      value: facets ? facets.companyCount.toLocaleString() : '—',
      label: 'companies hiring',
    },
    { value: CANDIDATES_HIRED_LABEL, label: 'candidates hired' },
  ]

  function search() {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (location !== LOCATIONS[0]) params.set('location', location)
    if (jobType !== JOB_TYPES[0]) params.set('type', jobType)
    navigate(params.size ? `/jobs?${params}` : '/jobs')
  }

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-violet-950 to-slate-950 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-orange-500/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-1/3 size-96 rounded-full bg-violet-500/25 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-[13px] font-medium text-white/60">
          Recruitment, end to end
        </p>
        <h1 className="max-w-2xl pt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Find a job you'll{' '}
          <span className="bg-gradient-to-r from-orange-300 via-rose-300 to-violet-300 bg-clip-text text-transparent">
            love
          </span>{' '}
          waking up for.
        </h1>
        <p className="max-w-xl pt-4 text-base text-white/70">
          Thousands of roles from companies that are actually hiring right
          now. Search, filter, and apply — no account needed to look.
        </p>

        <form
          className="mt-8 flex flex-col gap-2 rounded-2xl bg-white p-2 sm:flex-row sm:items-center"
          onSubmit={(event) => {
            event.preventDefault()
            search()
          }}
        >
          <div className="flex flex-1 items-center gap-2 rounded-xl px-3 py-1.5">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Job title or keyword"
              className="border-0 bg-transparent p-0 text-[13px] text-neutral-900 shadow-none focus-visible:ring-0"
            />
          </div>

          <Select value={location} onValueChange={setLocation}>
            <SelectTrigger className="w-full border border-neutral-200 bg-neutral-100 text-[13px] font-medium text-neutral-900 shadow-none hover:bg-neutral-200 sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {locations.map((option) => (
                <SelectItem key={option} value={option} className="text-[13px]">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={jobType} onValueChange={setJobType}>
            <SelectTrigger className="w-full border border-neutral-200 bg-neutral-100 text-[13px] font-medium text-neutral-900 shadow-none hover:bg-neutral-200 sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {JOB_TYPES.map((option) => (
                <SelectItem key={option} value={option} className="text-[13px]">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button type="submit" size="lg" className="text-[13px]">
            Search jobs
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-5">
          <span className="text-[13px] text-white/50">Popular:</span>
          {POPULAR_SEARCHES.map((term) => (
            <Link
              key={term}
              to={`/jobs?q=${encodeURIComponent(term)}`}
              className="rounded-full bg-white/10 px-3 py-1 text-[13px] text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              {term}
            </Link>
          ))}
        </div>

        <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-8">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {stat.value}
              </dt>
              <dd className="pt-1 text-[13px] text-white/60">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
