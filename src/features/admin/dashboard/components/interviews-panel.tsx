import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Phone, Video } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/section-card'
import { AvatarStack, StatusBadge, type StatusTone } from '@/components/data-table'
import type { Interview, InterviewMode, InterviewStatus } from '@/features/admin/interviews/api'
import { dayLabel, timeFormatter } from './format'
import { parseLocal } from '../data/dashboard'

const STATUS_TONE: Record<InterviewStatus, StatusTone> = {
  'Needs scheduling': 'warning',
  Scheduled: 'info',
  'Awaiting feedback': 'warning',
  Completed: 'success',
  Cancelled: 'neutral',
  'No-show': 'danger',
}

const MODE_ICON: Record<InterviewMode, typeof Video> = {
  Video,
  'On-site': MapPin,
  Phone,
}

type InterviewsPanelProps = {
  interviews: Interview[]
  now: Date
}

/** The next `UPCOMING_DAYS` days of scheduling, soonest first. */
export function InterviewsPanel({ interviews, now }: InterviewsPanelProps) {
  return (
    <SectionCard
      title="Upcoming interviews"
      description="The next 7 days, across every panel."
      contentClassName={interviews.length === 0 ? undefined : 'p-0'}
      action={
        <Button asChild variant="ghost" size="sm" className="text-[13px]">
          <Link to="/admin/interviews">
            Open interviews
            <ArrowRight />
          </Link>
        </Button>
      }
    >
      {interviews.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          Nothing scheduled in the next 7 days.
        </p>
      ) : (
        <ul className="divide-y">
          {interviews.map((interview) => {
            const start = parseLocal(interview.scheduledAt)
            const ModeIcon = MODE_ICON[interview.mode]
            return (
              <li
                key={interview.id}
                className="flex items-center gap-3 px-4 py-2.5"
              >
                <div className="w-24 shrink-0">
                  <p className="text-[13px] font-medium whitespace-nowrap">
                    {dayLabel(start, now)}
                  </p>
                  <p className="text-[11px] whitespace-nowrap text-muted-foreground">
                    {timeFormatter.format(start)}
                  </p>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {interview.candidateName}
                  </p>
                  <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                    <ModeIcon aria-hidden className="size-3 shrink-0" />
                    {interview.type}
                  </p>
                </div>

                <AvatarStack names={interview.panel} max={2} />

                <StatusBadge
                  label={interview.status}
                  tone={STATUS_TONE[interview.status]}
                />
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}
