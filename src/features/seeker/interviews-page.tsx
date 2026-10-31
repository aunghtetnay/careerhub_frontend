import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Phone, Video } from 'lucide-react'

import { StatusBadge } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, timeRange } from './components/format'
import { INTERVIEW_STATUS_TONE } from './components/stage-tone'
import { useMyInterviews, useScheduleInterview, type MyInterview } from './data/api'

const PAST_STATUSES = ['Awaiting feedback', 'Completed', 'Cancelled', 'No-show'] as const

function ApplicationLabel({ interview }: { interview: MyInterview }) {
  return (
    <p className="text-[11px] text-muted-foreground">
      {interview.job.title} at {interview.job.companyName}
    </p>
  )
}

/**
 * Real interviews from `/portal/interviews`, including any still `Needs
 * scheduling` — picking one of its `proposedSlots` calls
 * `PATCH /portal/interviews/:id/schedule`, a real, backend-validated write
 * (only one of the offered slots is accepted), not local-only state.
 */
export function SeekerInterviewsPage() {
  const { data: interviews = [], isLoading } = useMyInterviews()
  const scheduleInterview = useScheduleInterview()

  // Split by time as well as status. Nothing ever moves an interview from
  // `Scheduled` to a finished status — that is a recruiter action nobody
  // performs — so a round that happened last week stayed in Upcoming
  // forever. Because Upcoming sorts soonest-first, the stale ones sat at
  // the top and pushed the interview that is actually next to the bottom.
  // Read once on mount, like `StageAge`: `Date.now()` in a render body is
  // impure, and a clock that moves between re-renders could shuffle an
  // interview from one list to the other while someone is looking at it.
  const [now] = useState(() => Date.now())
  const isOver = (interview: MyInterview) =>
    new Date(interview.scheduledAt).getTime() + interview.durationMins * 60_000 < now

  const needsScheduling = interviews.filter((interview) => interview.status === 'Needs scheduling')
  const scheduled = [...interviews]
    .filter((interview) => interview.status === 'Scheduled' && !isOver(interview))
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
  const past = [...interviews]
    .filter(
      (interview) =>
        (PAST_STATUSES as readonly string[]).includes(interview.status) ||
        (interview.status === 'Scheduled' && isOver(interview)),
    )
    // Newest first: the one that just happened is the one being thought about.
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())

  return (
    <>
      <PageHeader
        title="Interviews"
        description="Scheduled interviews, and any open slots waiting for you to pick one."
      />

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {needsScheduling.map((interview) => (
            <SectionCard
              key={interview.id}
              title={interview.type}
              description={`${interview.job.title} at ${interview.job.companyName}`}
              action={
                <StatusBadge
                  label="Needs scheduling"
                  tone={INTERVIEW_STATUS_TONE['Needs scheduling']}
                />
              }
            >
              <p className="pb-3 text-[13px] text-muted-foreground">
                Pick a time with {interview.panel.join(', ')} ({interview.mode.toLowerCase()},{' '}
                {interview.durationMins} min).
              </p>
              <div className="flex flex-wrap gap-2">
                {interview.proposedSlots.map((slot) => (
                  <Button
                    key={slot}
                    variant="outline"
                    size="sm"
                    className="text-[13px]"
                    disabled={scheduleInterview.isPending}
                    onClick={() => scheduleInterview.mutate({ id: interview.id, scheduledAt: slot })}
                  >
                    {formatDate(slot)} · {timeRange(slot, interview.durationMins)}
                  </Button>
                ))}
              </div>
            </SectionCard>
          ))}

          <SectionCard title="Upcoming">
            {scheduled.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">Nothing scheduled yet.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {scheduled.map((interview) => (
                  <li key={interview.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium">{interview.type}</p>
                      <ApplicationLabel interview={interview} />
                      <p className="pt-0.5 text-[11px] text-muted-foreground">
                        {formatDate(interview.scheduledAt)} ·{' '}
                        {timeRange(interview.scheduledAt, interview.durationMins)} · {interview.mode}
                      </p>
                      {/* The whole point of the screen: where to actually
                          go. It used to say "Video" and stop there. */}
                      <JoinDetails interview={interview} />
                    </div>
                    <StatusBadge label="Scheduled" tone={INTERVIEW_STATUS_TONE.Scheduled} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {past.length > 0 && (
            <SectionCard title="Past">
              <ul className="flex flex-col gap-3">
                {past.map((interview) => (
                  <li key={interview.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium">{interview.type}</p>
                      <ApplicationLabel interview={interview} />
                      {/* The date was missing entirely here, which made two
                          past rounds for the same role indistinguishable. */}
                      <p className="pt-0.5 text-[11px] text-muted-foreground">
                        {formatDate(interview.scheduledAt)}
                      </p>
                    </div>
                    {interview.status === 'Scheduled' ? (
                      // It has happened, but nobody has recorded an outcome.
                      // "Scheduled" would be wrong in a Past list and
                      // "Completed" is a claim this app cannot make — the
                      // honest version is what it means for the candidate.
                      <StatusBadge label="Awaiting update" tone="neutral" />
                    ) : (
                      <StatusBadge
                        label={interview.status}
                        tone={INTERVIEW_STATUS_TONE[interview.status]}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <p className="text-[11px] text-muted-foreground">
            Looking for a role's full history?{' '}
            <Link to="/portal/applications" className="underline underline-offset-4">
              View your applications
            </Link>
            .
          </p>
        </div>
      )}
    </>
  )
}

/**
 * How to join, under a scheduled interview.
 *
 * A link is a button because that is what the candidate does with it. An
 * address is text because it is something they read and travel to. A phone
 * round with no arrangement recorded still says something, rather than
 * leaving the candidate to guess whether to call or wait.
 */
function JoinDetails({ interview }: { interview: MyInterview }) {
  if (interview.meetingLink) {
    return (
      <Button asChild size="sm" variant="outline" className="mt-2 h-7 text-[12px]">
        <a href={interview.meetingLink} target="_blank" rel="noreferrer">
          <Video aria-hidden className="size-3.5" />
          Join the interview
        </a>
      </Button>
    )
  }

  if (interview.location) {
    return (
      <p className="flex items-start gap-1.5 pt-1 text-[12px]">
        <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
        <span>{interview.location}</span>
      </p>
    )
  }

  if (interview.mode === 'Phone') {
    return (
      <p className="flex items-start gap-1.5 pt-1 text-[12px] text-muted-foreground">
        <Phone aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>They will call the number on your profile.</span>
      </p>
    )
  }

  // Scheduled with no way in — worth saying so, rather than showing nothing
  // and letting the candidate assume they missed an email.
  return (
    <p className="pt-1 text-[12px] text-muted-foreground">
      Joining details to follow from the team.
    </p>
  )
}
