import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bookmark, Briefcase, Building2, Check, MapPin, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth-context'
import { ApiError } from '@/lib/api-client'
import {
  useMyApplications,
  useSaveJob,
  useSavedJobIds,
  useUnsaveJob,
} from '@/features/seeker/data/api'
import { ApplyDialog } from './components/apply-dialog'
import { GRADIENT_TONES, formatPostedLabel, jobTags, usePublicJob } from './data/jobs'

/**
 * The public job detail page — reached from `JobCard`'s "Details" link
 * (`/jobs/:jobId`) on the home page and the `/jobs` board. Reads one job
 * from `GET /public/jobs/:id` — the list is paginated server-side now, so the
 * old "find it in the full list" approach would miss any job not on the
 * first page. A closed/draft/unknown id is a 404, shown as "not found".
 *
 * Only real `Job` fields are shown. There's no `description` column on the
 * backend model (see `api/prisma/schema.prisma`), so this doesn't fabricate
 * one — the page is built entirely from `title`/`department`/`location`/
 * `workMode`/`employmentType`/`openings`/`tags`/`requirements`/`postedAt`.
 *
 * Apply and Save are both real, backed by `/portal/*` (`api/src/portal/`) —
 * a signed-in `CANDIDATE` gets an `Apply now` button that opens
 * `ApplyDialog` (pick a CV, then answer the job's screening questions, if
 * it has any); once applied, it becomes a link to the application instead.
 * Plus a working bookmark toggle. A signed-out visitor still just gets routed to candidate
 * signup, same as before.
 */
export function PublicJobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const { status, user } = useAuth()
  const { data: job, isLoading, error } = usePublicJob(jobId)
  const notFound = error instanceof ApiError && error.status === 404
  const isError = !!error && !notFound
  const [applyOpen, setApplyOpen] = useState(false)
  const [justApplied, setJustApplied] = useState(false)

  const isCandidate = status === 'authenticated' && user?.type === 'CANDIDATE'

  const { data: applications = [] } = useMyApplications(isCandidate)
  const savedJobIds = useSavedJobIds(isCandidate)
  const saveJob = useSaveJob()
  const unsaveJob = useUnsaveJob()

  // Stable per job (was its index in the full list, which no longer exists
  // client-side): a cheap hash of the id picks the tone.
  const toneIndex = [...(jobId ?? '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  const tone = GRADIENT_TONES[toneIndex % GRADIENT_TONES.length]

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
      </div>
    )
  }

  if (isError || !job) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <p className="text-[13px] font-medium text-muted-foreground">
          {isError ? "Couldn't load this role." : 'Role not found.'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isError
            ? 'Try reloading the page.'
            : "This role isn't open anymore, or the link is wrong."}
        </h1>
        <Button asChild variant="outline" size="sm" className="text-[13px]">
          <Link to="/jobs">Back to all roles</Link>
        </Button>
      </div>
    )
  }

  const showApplyAsCandidate = status !== 'authenticated' || isCandidate
  const existingApplication = applications.find((application) => application.jobId === job.id)
  const isSaved = savedJobIds.has(job.id)

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Link
        to="/jobs"
        className="text-[13px] font-medium text-muted-foreground underline underline-offset-4"
      >
        ← Back to all roles
      </Link>

      <div className={`mt-6 flex flex-col gap-5 rounded-2xl bg-gradient-to-br p-6 sm:p-8 ${tone.card}`}>
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-base font-semibold text-foreground shadow-sm dark:bg-white/10"
          >
            {job.companyName[0]}
          </span>
          <div>
            <p className="text-[13px] font-medium text-foreground">{job.companyName}</p>
            <p className="text-[11px] text-muted-foreground">
              Posted {formatPostedLabel(job.postedAt)}
            </p>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {job.title}
          </h1>
          <div className="flex flex-wrap gap-1.5 pt-3">
            {jobTags(job).map((tag) => (
              <span
                key={tag}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${tone.pill}`}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-foreground/80">
          <span className="flex items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5" />
            {job.location}
          </span>
          <span className="flex items-center gap-1.5">
            <Building2 aria-hidden className="size-3.5" />
            {job.department}
          </span>
          <span className="flex items-center gap-1.5">
            <Briefcase aria-hidden className="size-3.5" />
            {job.employmentType} · {job.workMode}
          </span>
          <span className="flex items-center gap-1.5">
            <Users aria-hidden className="size-3.5" />
            {job.openings} opening{job.openings === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {isCandidate ? (
              existingApplication ? (
                <Button asChild size="lg" variant="outline" className="text-[13px]">
                  <Link to={`/portal/applications/${existingApplication.id}`}>
                    Applied — view application
                  </Link>
                </Button>
              ) : (
                <Button size="lg" className="text-[13px]" onClick={() => setApplyOpen(true)}>
                  Apply now
                </Button>
              )
            ) : showApplyAsCandidate ? (
              <Button asChild size="lg" className="text-[13px]">
                <Link to="/signup">Sign up to apply</Link>
              </Button>
            ) : null}

            {isCandidate && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="text-[13px]"
                disabled={saveJob.isPending || unsaveJob.isPending}
                onClick={() => (isSaved ? unsaveJob.mutate(job.id) : saveJob.mutate(job.id))}
              >
                <Bookmark aria-hidden className="size-4" fill={isSaved ? 'currentColor' : 'none'} />
                {isSaved ? 'Saved' : 'Save'}
              </Button>
            )}
          </div>

          {justApplied && !existingApplication && (
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
              <Check aria-hidden className="size-4" />
              Application submitted
            </span>
          )}
        </div>
      </div>

      {isCandidate && !existingApplication && (
        <ApplyDialog
          job={job}
          open={applyOpen}
          onOpenChange={setApplyOpen}
          onApplied={() => setJustApplied(true)}
        />
      )}

      {job.requirements.length > 0 && (
        <div className="mt-6 rounded-2xl border p-6 sm:p-8">
          <h2 className="text-[13px] font-semibold text-foreground">Requirements</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {job.requirements.map((requirement) => (
              <li
                key={requirement}
                className="flex items-start gap-2 text-[13px] text-muted-foreground"
              >
                <span aria-hidden className="mt-1.5 size-1 shrink-0 rounded-full bg-foreground/40" />
                {requirement}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
