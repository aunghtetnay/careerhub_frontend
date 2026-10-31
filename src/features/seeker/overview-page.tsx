import { Link } from 'react-router-dom'

import { JobCard } from '@/components/job-card'
import { StatusBadge } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { toJobCardData } from '@/features/marketing/data/jobs'
import { useAuth } from '@/lib/auth-context'
import { APPLICATION_STAGE_TONE } from './components/stage-tone'
import { formatDate } from './components/format'
import { useMyApplications, useMyInterviews, useMyOffers, useSavedJobs } from './data/api'

// Five, not three: three rows left the card noticeably short next to the
// one beside it, which read as a rendering fault rather than a short list.
const RECENT_COUNT = 5
const SAVED_PREVIEW_COUNT = 2
const TERMINAL_STAGES = ['Hired', 'Rejected'] as const

/**
 * Candidate-facing counterpart to the admin dashboard — composed
 * client-side from the same real `/portal/*` hooks the other seeker pages
 * use, same "no dedicated overview endpoint" convention Analytics already
 * established, rather than a separate summary-only mock.
 */
export function SeekerHomePage() {
  const { user } = useAuth()
  const firstName = user?.name.split(' ')[0] ?? 'there'

  const { data: applications = [], isLoading: applicationsLoading } = useMyApplications()
  const { data: interviews = [] } = useMyInterviews()
  const { data: offers = [] } = useMyOffers()
  const { data: saved = [], isLoading: savedLoading } = useSavedJobs()

  const activeApplications = applications.filter(
    (application) => !(TERMINAL_STAGES as readonly string[]).includes(application.stage),
  ).length
  const needsScheduling = interviews.filter((interview) => interview.status === 'Needs scheduling')
  const offersAwaitingResponse = offers.filter((offer) => offer.status === 'Sent')

  const recent = [...applications]
    .sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime())
    .slice(0, RECENT_COUNT)

  /**
   * Each tile counts everything the tab it opens contains, and says
   * separately how much of that is waiting on you.
   *
   * They used to count only the waiting part: "Offers awaiting response: 0"
   * sat next to an Offers tab holding one accepted offer, which reads as a
   * broken number rather than an accurate one. The total is what makes the
   * tile and the tab agree; the second line is what stops a real action
   * getting lost inside it.
   */
  const stats = [
    {
      label: 'Active applications',
      value: activeApplications,
      to: '/portal/applications',
      waiting: null,
    },
    {
      label: 'Interviews',
      value: interviews.length,
      to: '/portal/interviews',
      waiting: needsScheduling.length > 0 ? `${needsScheduling.length} to schedule` : null,
    },
    {
      label: 'Offers',
      value: offers.length,
      to: '/portal/offers',
      waiting:
        offersAwaitingResponse.length > 0
          ? `${offersAwaitingResponse.length} awaiting your response`
          : null,
    },
    // `?tab=saved` — a tile labelled "Saved jobs" that opens the board's
    // default tab makes the number look unrelated to what you land on.
    { label: 'Saved jobs', value: saved.length, to: '/portal/jobs?tab=saved', waiting: null },
  ]

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Here's where your job search stands."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="block">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent>
                <p className="text-[13px] text-muted-foreground">{stat.label}</p>
                <p className="pt-2 text-2xl font-semibold tracking-tight tabular-nums">
                  {stat.value}
                </p>
                {stat.waiting ? (
                  <p className="pt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    {stat.waiting}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {(needsScheduling.length > 0 || offersAwaitingResponse.length > 0) && (
        <div className="pt-4">
          <SectionCard
            title="Needs your attention"
            description="Things waiting on you, not on a recruiter."
          >
            <ul className="flex flex-col gap-3">
              {needsScheduling.map((interview) => (
                <li key={interview.id} className="flex items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 text-[13px]">
                    Pick a time for &quot;{interview.type}&quot; — {interview.job.title} at{' '}
                    {interview.job.companyName}
                  </p>
                  <Button asChild size="sm" variant="outline" className="shrink-0 text-[13px]">
                    <Link to="/portal/interviews">Review</Link>
                  </Button>
                </li>
              ))}
              {offersAwaitingResponse.map((offer) => (
                <li key={offer.id} className="flex items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 text-[13px]">
                    Respond to your offer from {offer.job.companyName}
                  </p>
                  <Button asChild size="sm" variant="outline" className="shrink-0 text-[13px]">
                    <Link to="/portal/offers">Review</Link>
                  </Button>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}

      <div className="grid gap-4 pt-4 lg:grid-cols-2">
        <SectionCard
          title="Recent applications"
          action={
            <Link
              to="/portal/applications"
              className="text-[13px] font-medium underline underline-offset-4"
            >
              View all
            </Link>
          }
        >
          {applicationsLoading ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : recent.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              Nothing yet — browse{' '}
              <Link to="/jobs" className="underline underline-offset-4">
                the job board
              </Link>{' '}
              and apply to a role.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {recent.map((application) => (
                <li key={application.id}>
                  <Link
                    to={`/portal/applications/${application.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg -mx-2 px-2 py-1.5 transition-colors hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {application.job.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {application.job.companyName} · Applied {formatDate(application.createdAt)}
                      </p>
                    </div>
                    <StatusBadge
                      label={application.stage}
                      tone={APPLICATION_STAGE_TONE[application.stage]}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Saved jobs"
          action={
            <Link
              to="/portal/jobs?tab=saved"
              className="text-[13px] font-medium underline underline-offset-4"
            >
              View all
            </Link>
          }
        >
          {savedLoading ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : saved.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              Nothing saved yet — browse{' '}
              <Link to="/jobs" className="underline underline-offset-4">
                the job board
              </Link>{' '}
              and bookmark a few.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {saved.slice(0, SAVED_PREVIEW_COUNT).map((job, index) => (
                <JobCard
                  key={job.id}
                  job={toJobCardData(job)}
                  toneIndex={index}
                  href={`/jobs/${job.id}`}
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </>
  )
}
