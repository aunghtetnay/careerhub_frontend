import { Link } from 'react-router-dom'

import { Skeleton } from '@/components/ui/skeleton'
import { GRADIENT_TONES, usePublicJobFacets, type Facet } from '../data/jobs'

type Category = {
  name: string
  openRoles: number
}

/** Real department values from the open roles actually posted, counted
 * server-side (`GET /public/jobs/facets`) — there's no fixed category
 * taxonomy on the backend (see `data/jobs.ts`'s own note), so this list is
 * only as long as the real data makes it. Busiest first. */
function categoriesFrom(facets: Facet[]): Category[] {
  return facets
    .map((facet) => ({ name: facet.value, openRoles: facet.count }))
    .sort((a, b) => b.openRoles - a.openRoles)
}

/**
 * No per-category icon on purpose — six little glyphs saying "Engineering",
 * "Design", "Sales" add noise without adding information the label doesn't
 * already carry. Colour and a big letter mark do the visual work instead.
 */
export function CategoryGrid() {
  const { data: facets, isLoading, isError } = usePublicJobFacets()
  const categories = categoriesFrom(facets?.categories ?? [])

  if (isError || (!isLoading && categories.length === 0)) return null

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
      <div className="flex items-end justify-between gap-4 pb-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Browse by category
          </h2>
          <p className="pt-1.5 text-[13px] text-muted-foreground">
            Find roles in the field you already know.
          </p>
        </div>
        <Link
          to="/jobs"
          className="hidden text-[13px] font-medium underline underline-offset-4 sm:inline"
        >
          View all roles
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {isLoading
          ? Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-2xl" />
            ))
          : categories.map((category, index) => {
              const tone = GRADIENT_TONES[index % GRADIENT_TONES.length]
              return (
                <Link
                  key={category.name}
                  to={`/jobs?category=${encodeURIComponent(category.name)}`}
                  className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br p-4 ${tone.card}`}
                >
                  <span
                    aria-hidden
                    className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold ${tone.accent}`}
                  >
                    {category.name[0]}
                  </span>
                  <p className="pt-4 text-[13px] font-semibold text-foreground">
                    {category.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {category.openRoles} open role{category.openRoles === 1 ? '' : 's'}
                  </p>
                </Link>
              )
            })}
      </div>
    </section>
  )
}
