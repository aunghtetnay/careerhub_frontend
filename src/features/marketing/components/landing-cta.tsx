import { Link } from 'react-router-dom'

/** Two audiences, two colours, no icons — the headline and button do the work. */
export function LandingCta() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 p-8 text-white">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Looking for your next role?
          </h2>
          <p className="max-w-sm pt-2 text-[13px] text-white/80">
            Create a profile once, apply everywhere, and keep every
            application in one place.
          </p>
          <Link
            to="/signup"
            className="mt-6 inline-flex rounded-lg bg-white px-4 py-2 text-[13px] font-medium text-violet-700 transition-colors hover:bg-white/90"
          >
            Create your profile
          </Link>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-neutral-950 to-neutral-800 p-8 text-white dark:from-neutral-900 dark:to-neutral-800">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Hiring for your team?
          </h2>
          <p className="max-w-sm pt-2 text-[13px] text-white/70">
            Publish a role, track every applicant, and run the whole pipeline
            from one dashboard.
          </p>
          <Link
            to="/employers"
            className="mt-6 inline-flex rounded-lg bg-white px-4 py-2 text-[13px] font-medium text-neutral-900 transition-colors hover:bg-white/90"
          >
            Post a job
          </Link>
        </div>
      </div>
    </section>
  )
}
