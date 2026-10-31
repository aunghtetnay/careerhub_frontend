import { AvatarStack, PersonAvatar, StatusBadge, TagPill } from '@/components/data-table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import type { Interview } from '../api'
import { STATUS_TONE } from './interview-status-tone'
import { InterviewScorecards } from './interview-scorecards'

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function timeRange(startIso: string, durationMins: number) {
  const start = new Date(startIso)
  const end = new Date(start.getTime() + durationMins * 60_000)
  return `${timeFormatter.format(start)} – ${timeFormatter.format(end)}`
}

type InterviewSummarySheetProps = {
  interview: Interview | null
  onOpenChange: (open: boolean) => void
}

/**
 * Read-only, same shape as `CandidateProfileSheet`. Named "summary" rather
 * than "scorecards" on purpose — `scorecardsSubmitted` is only ever a count
 * in this data model, not per-panelist content, so this can't actually show
 * what a scorecard says, only how many are in.
 */
export function InterviewSummarySheet({
  interview,
  onOpenChange,
}: InterviewSummarySheetProps) {
  return (
    <Sheet open={interview !== null} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-md">
        {interview && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3">
                <PersonAvatar name={interview.candidateName} className="size-9 text-[13px]" />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{interview.candidateName}</SheetTitle>
                  <SheetDescription className="truncate">{interview.role}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <dl className="flex flex-col gap-4 overflow-y-auto p-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge
                    label={interview.status}
                    tone={STATUS_TONE[interview.status]}
                  />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Type</dt>
                <dd>
                  <TagPill label={interview.type} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Scheduled</dt>
                <dd className="text-right font-medium">
                  {dayFormatter.format(new Date(interview.scheduledAt))}
                  <span className="ml-1 text-muted-foreground">
                    · {timeRange(interview.scheduledAt, interview.durationMins)}
                  </span>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Mode</dt>
                <dd className="text-right font-medium">{interview.mode}</dd>
              </div>

              {/* Shown to the recruiter too, not only mailed to the
                  candidate — the first question when a round is about to
                  start is "what's the link", and hunting for the original
                  email is not an answer. */}
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-muted-foreground">
                  {interview.mode === 'On-site' ? 'Address' : 'Join'}
                </dt>
                <dd className="min-w-0 text-right font-medium break-words">
                  {interview.meetingLink ? (
                    <a
                      href={interview.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                    >
                      {interview.meetingLink}
                    </a>
                  ) : (
                    (interview.location ??
                      (interview.mode === 'Phone'
                        ? 'Calling the number on their profile'
                        : 'Not set'))
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Panel</dt>
                <dd>
                  <AvatarStack names={interview.panel} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Scorecards</dt>
                <dd
                  className={cn(
                    'text-right font-medium tabular-nums',
                    interview.scorecardsSubmitted === interview.panel.length
                      ? 'text-foreground'
                      : 'text-muted-foreground',
                  )}
                >
                  {interview.scorecardsSubmitted}/{interview.panel.length}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Interview id</dt>
                <dd className="text-right font-medium text-muted-foreground">
                  {interview.id}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-3 border-t pt-4">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Scorecards
              </p>
              <InterviewScorecards interviewId={interview.id} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
