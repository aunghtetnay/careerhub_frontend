import { downloadCsv, type CsvColumn } from '@/lib/csv'
import { useMemo } from 'react'
import { Download } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { SectionHeading } from '@/components/reporting/section-heading'
import { PeriodPicker } from '@/components/reporting/period-picker'
import { ChartCard } from '@/components/charts/chart-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useCandidates } from '@/features/admin/candidates/api'
import { usePipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import { useHires } from '@/features/admin/onboarding/api'
import {
  formatPeriod,
  periodFromParams,
  type ReportingPeriod,
} from '@/lib/reporting-period'
import {
  FunnelChart,
  HiresOverTimeChart,
  SourceChart,
  TimeInStageChart,
} from './components/analytics-charts'
import { ActivityTiles } from './components/activity-tiles'
import { computeAnalyticsSlice } from './data/analytics'
import { usePipelineReport } from './data/pipeline-report-api'
import { useAnalyticsSummary } from './data/summary-api'
import { RejectionReasonsPanel, StalledPanel } from './components/pipeline-health'
import { stageLabel } from '@/features/admin/candidates/pipeline-stage-config-api'

const FUNNEL_EXPORT_COLUMNS: CsvColumn<{ label: string; candidates: number; conversion: number }>[] = [
  { header: 'Stage', value: (row) => row.label },
  { header: 'Reached', value: (row) => row.candidates },
  { header: 'Conversion %', value: (row) => row.conversion },
]

export function AnalyticsPage() {
  const { companyId } = useCurrentCompany()
  const [searchParams, setSearchParams] = useSearchParams()

  // URL-backed so a filtered report can be linked to and reloaded — the
  // same pattern the platform Companies table uses for its filters.
  const period = useMemo(() => periodFromParams(searchParams), [searchParams])

  function changePeriod(next: ReportingPeriod) {
    const params = new URLSearchParams(searchParams)
    params.set('period', next.preset)
    if (next.preset === 'Custom range') {
      params.set('from', next.from.toISOString())
      params.set('to', next.to.toISOString())
    } else {
      // A named preset re-resolves from today on every load, so storing its
      // dates would freeze "This year" to whenever the link was made.
      params.delete('from')
      params.delete('to')
    }
    setSearchParams(params, { replace: true })
  }

  const { data: candidates = [], isLoading: candidatesLoading, isError: candidatesError } = useCandidates(companyId)
  const { data: hires = [], isLoading: hiresLoading, isError: hiresError } = useHires(companyId)
  const { data: stageConfig } = usePipelineStageConfig(companyId)

  // The two server-side reports. They date the same events differently on
  // purpose — see each section's heading.
  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
  } = useAnalyticsSummary(period)
  const { data: report } = usePipelineReport(companyId, period)

  const isLoading = candidatesLoading || hiresLoading
  const isError = candidatesError || hiresError

  // Still derived in the browser: hires per month and hires by source come
  // from lists this screen already holds and need no stage history.
  const slice = useMemo(
    () => computeAnalyticsSlice(candidates, hires, period),
    [candidates, hires, period],
  )

  const funnelRows = useMemo(
    () =>
      (report?.funnel ?? []).map((step) => ({
        stage: step.stage,
        label: stageLabel(stageConfig, step.stage),
        candidates: step.reached,
        conversion: step.conversionPct,
      })),
    [report, stageConfig],
  )

  const timeInStageRows = useMemo(
    () =>
      (report?.timeInStage ?? []).map((stage) => ({
        stage: stage.stage,
        label: stageLabel(stageConfig, stage.stage),
        days: stage.avgDays,
      })),
    [report, stageConfig],
  )

  const header = (
    <PageHeader
      title="Analytics"
      description="How the funnel is actually performing."
      actions={
        <Button
          variant="outline"
          size="sm"
          className="text-[13px]"
          disabled={!report}
          onClick={() => downloadCsv('hiring-funnel', FUNNEL_EXPORT_COLUMNS, funnelRows)}
        >
          <Download />
          <span className="hidden sm:inline">Export</span>
        </Button>
      }
    />
  )

  if (isError) {
    return (
      <>
        {header}
        <p className="text-[13px] text-destructive">
          Couldn't load analytics. Try reloading the page.
        </p>
      </>
    )
  }

  return (
    <>
      {header}

      <div className="pb-5">
        <PeriodPicker period={period} onChange={changePeriod} />
      </div>

      {/* Two sections, two different questions about the same dates. The
          headings carry the distinction because the numbers cannot: this
          one counts offers *sent* in the window, the one below counts the
          window's applicants who ever reached Offer — and an offer sent
          this month to someone who applied last year is only in the first.
          Unlabelled, that gap reads as a bug. */}
      <SectionHeading
        title="Activity"
        description={`What happened between ${formatPeriod(period)}, whenever the people involved first applied. Each figure is compared with the same length of time immediately before.`}
      />
      <ActivityTiles summary={summary} isLoading={summaryLoading} isError={summaryError} />

      {/* Event-dated like the tiles above it, not cohort-dated like the
          funnel below: these are the rejections that *happened* in the
          window, whoever they were and whenever they applied. */}
      {report && (
        <div className="pt-4">
          <RejectionReasonsPanel
            rejections={report.rejections}
            windowDays={report.windowDays}
          />
        </div>
      )}

      <SectionHeading
        className="pt-8"
        title="Funnel"
        description={
          report
            ? `The ${report.cohortSize.toLocaleString()} ${report.cohortSize === 1 ? 'candidate who applied' : 'candidates who applied'} in this period, followed wherever they got to since — including after the period ended.${
                report.timeToHire
                  ? ` Median time to hire was ${report.timeToHire.medianDays} days across ${report.timeToHire.hires} ${report.timeToHire.hires === 1 ? 'hire' : 'hires'}.`
                  : ''
              }`
            : 'Loading…'
        }
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-64 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard
            title="Hiring funnel"
            description="How many of this period's applicants ever reached each stage, including those later rejected. Conversion is from the stage before."
            tableView={{
              columns: ['Stage', 'Reached', 'Conversion'],
              rows: funnelRows.map((stage) => [
                stage.label,
                stage.candidates.toLocaleString(),
                `${stage.conversion}%`,
              ]),
            }}
          >
            <FunnelChart data={funnelRows} />
          </ChartCard>

          <ChartCard
            title="Hires over time"
            description="Hires completed each month."
            tableView={{
              columns: ['Month', 'Hires'],
              rows: slice.hiresOverTime.map((month) => [month.month, month.hires]),
            }}
          >
            <HiresOverTimeChart data={slice.hiresOverTime} />
          </ChartCard>

          <ChartCard
            title="Hires by source"
            description="Which channels produce hires, not just applicants."
            tableView={{
              columns: ['Source', 'Hires', 'Applicants', 'Hire rate'],
              rows: slice.sources.map((source) => [
                source.source,
                source.hires,
                source.applicants.toLocaleString(),
                source.applicants === 0
                  ? '—'
                  : `${((source.hires / source.applicants) * 100).toFixed(1)}%`,
              ]),
            }}
          >
            <SourceChart data={slice.sources} />
          </ChartCard>

          <ChartCard
            title="Average time in stage"
            description="How long each stage actually takes, measured between recorded moves. Candidates still in a stage are excluded — they haven't finished it."
            tableView={{
              columns: ['Stage', 'Avg days', 'Median days', 'Based on'],
              rows: (report?.timeInStage ?? []).map((stage) => [
                stageLabel(stageConfig, stage.stage),
                stage.avgDays,
                stage.medianDays,
                `${stage.samples} ${stage.samples === 1 ? 'move' : 'moves'}`,
              ]),
            }}
          >
            <TimeInStageChart data={timeInStageRows} />
          </ChartCard>
        </div>
      )}

      {report && (
        <>
          {/* Deliberately not windowed, and it says so — "who has gone
              quiet" is a question about today, and a date filter would
              hide exactly the oldest cases it exists to surface. */}
          <SectionHeading
            className="pt-8"
            title="Right now"
            description="Current state, not affected by the period above."
          />
          <StalledPanel stalled={report.stalled} stageConfig={stageConfig} />
        </>
      )}
    </>
  )
}
