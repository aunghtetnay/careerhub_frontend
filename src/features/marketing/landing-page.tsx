import { CategoryGrid } from './components/category-grid'
import { FeaturedJobs } from './components/featured-jobs'
import { HowItWorks } from './components/how-it-works'
import { LandingCta } from './components/landing-cta'
import { LandingHero } from './components/landing-hero'

/**
 * Five sections, in order: Hero (search + filters), Browse by category,
 * Recommended jobs, How it works, and a closing CTA split between
 * candidates and employers. Colour carries the "interesting" the request
 * asked for — icons are used sparingly (search, bookmark, location pin) and
 * skipped everywhere a label or a colour already says the same thing.
 *
 * Content is mock (`data/jobs.ts`), deliberately separate from the admin
 * `Job` model — a public listing card and an internal requisition show
 * different fields, and the two surfaces are meant to stay decoupled.
 */
export function LandingPage() {
  return (
    <>
      <LandingHero />
      <CategoryGrid />
      <FeaturedJobs />
      <HowItWorks />
      <LandingCta />
    </>
  )
}
