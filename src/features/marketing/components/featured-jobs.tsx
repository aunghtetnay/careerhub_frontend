import { Link } from 'react-router-dom'

import { Skeleton } from '@/components/ui/skeleton'
import { JobCard } from '@/components/job-card'
import { useSaveJob, useSavedJobIds, useUnsaveJob } from '@/features/seeker/data/api'
import { useAuth } from '@/lib/auth-context'
import { toJobCardData, usePublicJobsPage } from '../data/jobs'

const TEASER_COUNT = 6

/** The newest six of the real board (one server page), not a separate
 * curated list — see `JobCard`. */
export function FeaturedJobs() {
  const { data, isLoading, isError } = usePublicJobsPage({ pageSize: TEASER_COUNT })
  const jobs = data?.items ?? []

  const { user } = useAuth()
  const isCandidate = user?.type === 'CANDIDATE'
  const savedJobIds = useSavedJobIds(isCandidate)
  const saveJob = useSaveJob()
  const unsaveJob = useUnsaveJob()

  return (
    <section className="bg-muted/30 py-14">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 pb-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Recommended jobs
            </h2>
            <p className="pt-1.5 text-[13px] text-muted-foreground">
              Fresh roles from companies actively hiring this week.
            </p>
          </div>
          <Link
            to="/jobs"
            className="hidden text-[13px] font-medium underline underline-offset-4 sm:inline"
          >
            View all roles
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: TEASER_COUNT }).map((_, index) => (
              <Skeleton key={index} className="h-48 w-full rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <p className="text-[13px] text-destructive">
            Couldn't load open roles. Try reloading the page.
          </p>
        ) : jobs.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            No open roles right now — check back soon.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.slice(0, TEASER_COUNT).map((job, index) => (
              <JobCard
                key={job.id}
                job={toJobCardData(job)}
                toneIndex={index}
                href={`/jobs/${job.id}`}
                {...(isCandidate
                  ? {
                      saved: savedJobIds.has(job.id),
                      onToggleSave: () =>
                        savedJobIds.has(job.id)
                          ? unsaveJob.mutate(job.id)
                          : saveJob.mutate(job.id),
                    }
                  : {})}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
