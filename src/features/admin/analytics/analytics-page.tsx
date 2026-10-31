import { downloadCsv, type CsvColumn } from '@/lib/csv'
import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { ChartCard } from '@/components/charts/chart-card'
import { StatTile } from '@/components/charts/stat-tile'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useCandidates } from '@/features/admin/candidates/api'
import { usePipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import { useHires } from '@/features/admin/onboarding/api'
import { useOffers } from '@/features/admin/offers/api'
import {
  FunnelChart,
  HiresOverTimeChart,
  SourceChart,
  TimeInStageChart,
} from './components/analytics-charts'
import {
  DATE_RANGES,
  RANGE_DAYS,
  computeAnalyticsSlice,
  type DateRange,
} from './data/analytics'
import { usePipelineReport } from './data/pipeline-report-api'
import { RejectionReasonsPanel, StalledPanel } from './components/pipeline-health'
import { stageLabel } from '@/features/admin/candidates/pipeline-stage-config-api'

const FUNNEL_EXPORT_COLUMNS: CsvColumn<{ label: string; candidates: number; conversion: number }>[] = [
  { header: 'Stage', value: (row) => row.label },
  { header: 'Reached', value: (row) => row.candidates },
  { header: 'Conversion %', value: (row) => row.conversion },
]

export function AnalyticsPage() {
  const { companyId } = useCurrentCompany()
  // One range control scoping every panel — never per-chart filters.
  const [range, setRange] = useState<DateRange>('Last 6 months')

  const { data: candidates = [], isLoading: candidatesLoading, isError: candidatesError } = useCandidates(companyId)
  const { data: offers = [], isLoading: offersLoading, isError: offersError } = useOffers(companyId)
  const { data: hires = [], isLoading: hiresLoading, isError: hiresError } = useHires(companyId)
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  // The history-derived half of this screen. Kept separate from
  // `computeAnalyticsSlice` rather than folded into it: everything in there
  // is derived in the browser from lists it already has, and these need a
  // server-side walk over every stage event.
  const { data: report } = usePipelineReport(companyId, RANGE_DAYS[range])

  const isLoading = candidatesLoading || offersLoading || hiresLoading
  const isError = candidatesError || offersError || hiresError

  const slice = useMemo(
    () => computeAnalyticsSlice(candidates, offers, hires, range),
    [candidates, offers, hires, range],
  )

  // Mapped into the existing chart shapes rather than changing the charts:
  // the visual encoding was already right, only the numbers behind it were
  // approximations.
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

  // The KPI tile used to measure `createdAt` → `lastActivity` on candidates
  // currently sitting at Hired, which is only "roughly when they were
  // hired". The real Hired event is now recorded, so the honest number
  // replaces it — and says how many hires it is based on, because a median
  // over two is not a metric.
  const kpis = useMemo(() => {
    if (!report) return slice.kpis
    return slice.kpis.map((kpi) =>
      kpi.key !== 'timeToHire'
        ? kpi
        : {
            ...kpi,
            value: report.timeToHire ? `${report.timeToHire.medianDays} days` : '—',
            deltaLabel: report.timeToHire
              ? `${report.timeToHire.hires} ${report.timeToHire.hires === 1 ? 'hire' : 'hires'}`
              : 'No hires yet',
            delta: 0,
          },
    )
  }, [report, slice.kpis])

  if (isLoading) {
    return (
      <>
        <PageHeader title="Analytics" description="How the funnel is actually performing." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-4 pt-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-64 w-full" />
          ))}
        </div>
      </>
    )
  }

  if (isError) {
    return (
      <>
        <PageHeader title="Analytics" description="How the funnel is actually performing." />
        <p className="text-[13px] text-destructive">
          Couldn't load analytics. Try reloading the page.
        </p>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description="How the funnel is actually performing."
        actions={
          <Button
            variant="outline"
            size="sm"
            className="text-[13px]"
            // The funnel is the one table here anyone wants in a
            // spreadsheet; the rest of the screen is already readable as
            // numbers. Disabled until the report has loaded, rather than
            // exporting an empty file.
            disabled={!report}
            onClick={() =>
              downloadCsv('hiring-funnel', FUNNEL_EXPORT_COLUMNS, funnelRows)
            }
          >
            <Download />
            <span className="hidden sm:inline">Export</span>
          </Button>
        }
      />

      <div
        role="group"
        aria-label="Date range"
        className="flex flex-wrap items-center gap-1 pb-4"
      >
        {DATE_RANGES.map((option) => {
          const isActive = option === range
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isActive}
              onClick={() => setRange(option)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                isActive
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              {option}
            </button>
          )
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <StatTile
            key={kpi.key}
            label={kpi.label}
            value={kpi.value}
            delta={kpi.delta}
            deltaLabel={kpi.deltaLabel}
            higherIsBetter={kpi.higherIsBetter}
          />
        ))}
      </div>

      <div className="grid gap-4 pt-4 lg:grid-cols-2">
        {/* Two different funnels were possible here. This is the cohort one:
            of the people who applied in this window, how many *ever* reached
            each stage. The old version inferred it from each candidate's
            current stage, which cannot tell someone who interviewed and was
            rejected from someone who never interviewed at all — and those
            are the two cases a funnel exists to separate. */}
        <ChartCard
          title="Hiring funnel"
          description={
            report
              ? `Of the ${report.cohortSize.toLocaleString()} candidates who applied in the last ${report.windowDays} days, how many ever reached each stage — including those later rejected. Conversion is from the stage before.`
              : 'Loading…'
          }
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
            rows: slice.hiresOverTime.map((month) => [
              month.month,
              month.hires,
            ]),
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

        {/* Completed spells only. A candidate still sitting in Screening has
            not finished Screening, and counting them would make every
            average drift upward just because time passes. `samples` is in
            the table so a mean over three people is not read as a trend. */}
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

      {report && (
        <div className="grid gap-4 pt-4 lg:grid-cols-2">
          <StalledPanel stalled={report.stalled} stageConfig={stageConfig} />
          <RejectionReasonsPanel
            rejections={report.rejections}
            windowDays={report.windowDays}
          />
        </div>
      )}
    </>
  )
}
