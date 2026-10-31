import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, CalendarDays, FileSignature, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { navItemFor } from '@/components/layout/admin-nav'
import { usePermissions } from '@/lib/permissions'
import { useCandidates } from '@/features/admin/candidates/api'
import { usePipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import { useInterviews } from '@/features/admin/interviews/api'
import { useJobs } from '@/features/admin/jobs/api'
import { useOffers } from '@/features/admin/offers/api'
import { useHires } from '@/features/admin/onboarding/api'
import { ActivityPanel } from './components/activity-panel'
import { AttentionPanel } from './components/attention-panel'
import { InterviewsPanel } from './components/interviews-panel'
import { PipelinePanel } from './components/pipeline-panel'
import {
  needsAttention,
  pipelineByStage,
  recentActivity,
  summarise,
  upcomingInterviews,
} from './data/dashboard'

/**
 * Every number on this screen is derived from the same modules the grids read
 * — see `data/dashboard.ts` for why there is no dashboard-specific mock data.
 *
 * "Last 30 days" from the placeholder version is gone: nothing here is a
 * period-over-period figure yet (that needs a previous snapshot to compare
 * against, which the mocks don't have — same reasoning as the HRIS Integration
 * health tiles), so a range control with nothing to scope would be decorative.
 */
export function DashboardPage() {
  const { companyId } = useCurrentCompany()
  const { canSeeNav } = usePermissions()
  // Only link to modules this role can open (an INTERVIEWER has no Offers
  // or Analytics), so a tile never bounces them back here.
  const canOpen = (url: string) => canSeeNav(navItemFor(url)?.roles)
  const { data: companyJobs = [] } = useJobs(companyId)
  const { data: companyCandidates = [] } = useCandidates(companyId)
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  const { data: companyInterviews = [] } = useInterviews(companyId)
  const { data: companyOffers = [] } = useOffers(companyId)
  const { data: companyHires = [] } = useHires(companyId)

  // A fixed instant per render, not a ticking clock — every panel below reads
  // the same `now`, and it changing mid-render would put panels out of step
  // with each other.
  const now = useMemo(() => new Date(), [])

  const summary = useMemo(
    () => summarise(now, companyJobs, companyCandidates, companyInterviews, companyOffers),
    [now, companyJobs, companyCandidates, companyInterviews, companyOffers],
  )
  const stages = useMemo(
    () => pipelineByStage(companyCandidates, stageConfig),
    [companyCandidates, stageConfig],
  )
  const interviews = useMemo(
    () => upcomingInterviews(now, companyInterviews),
    [now, companyInterviews],
  )
  const attention = useMemo(
    () => needsAttention(now, companyCandidates, companyInterviews, companyOffers, companyHires),
    [now, companyCandidates, companyInterviews, companyOffers, companyHires],
  )
  const activity = useMemo(() => recentActivity(companyCandidates), [companyCandidates])

  const stats = [
    {
      label: 'Open requisitions',
      value: summary.openRequisitions,
      caption: `${summary.openings} opening${summary.openings === 1 ? '' : 's'}`,
      icon: Briefcase,
      to: '/admin/jobs',
    },
    {
      label: 'Active candidates',
      value: summary.activeCandidates,
      // The definition, not just a sub-count. This tile counts the four
      // non-terminal stages, and a tester read it as wrong because the list
      // it linked to showed Hired and Rejected too. The caption says what
      // is counted and the link now lands on exactly that set.
      caption: `still in play · ${summary.inInterview} in interview`,
      icon: Users,
      to: '/admin/candidates?stage=Active',
    },
    {
      label: 'Interviews this week',
      value: summary.upcomingInterviews,
      caption: `${summary.interviewsToday} today`,
      icon: CalendarDays,
      to: '/admin/interviews',
    },
    {
      label: 'Offers out',
      value: summary.offersOut,
      caption: `${summary.offersAwaitingApproval} awaiting approval`,
      icon: FileSignature,
      to: '/admin/offers',
    },
  ]

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Pipeline health across every open requisition."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.filter((stat) => canOpen(stat.to)).map((stat) => (
          <Link key={stat.label} to={stat.to} className="block">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-muted-foreground">
                    {stat.label}
                  </p>
                  <stat.icon className="size-4 text-muted-foreground" />
                </div>
                <p className="pt-2 text-2xl font-semibold tracking-tight tabular-nums">
                  {stat.value}
                </p>
                <p className="pt-1 text-[11px] text-muted-foreground">
                  {stat.caption}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 pt-4 lg:grid-cols-2">
        <PipelinePanel stages={stages} />
        <InterviewsPanel interviews={interviews} now={now} />
        <AttentionPanel items={attention} />
        <ActivityPanel candidates={activity} now={now} />
      </div>

      {canOpen('/admin/analytics') && (
        <div className="flex justify-end pt-4">
          <Button asChild variant="outline" size="sm" className="text-[13px]">
            <Link to="/admin/analytics">Open Analytics for trends</Link>
          </Button>
        </div>
      )}
    </>
  )
}
