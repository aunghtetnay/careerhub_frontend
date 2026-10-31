import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type {
  FunnelStage,
  MonthlyHires,
  SourceRow,
  StageDuration,
} from '../data/analytics'

/**
 * Shared axis/grid chrome. Gridlines are solid hairlines — dashing reads as
 * "threshold" or "projection" when it is only a grid.
 */
const GRID = {
  stroke: 'var(--border)',
  strokeDasharray: '0',
} as const

const AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
} as const

/* -------------------------------------------------------------------------- */
/* Hiring funnel                                                               */
/* -------------------------------------------------------------------------- */

const funnelConfig = {
  candidates: { label: 'Candidates' },
} satisfies ChartConfig

/**
 * Ordered categories, so the ordinal ramp applies: one hue, light to dark.
 * This is not a value-ramp on nominal categories — funnel stages have a real
 * order, and the ramp encodes that order rather than re-encoding bar length.
 */
export function FunnelChart({ data }: { data: FunnelStage[] }) {
  return (
    <ChartContainer config={funnelConfig} className="h-[260px] w-full">
      <BarChart
        accessibilityLayer
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 56, top: 4, bottom: 4 }}
      >
        <CartesianGrid {...GRID} horizontal={false} />
        <XAxis type="number" dataKey="candidates" hide />
        <YAxis
          {...AXIS}
          type="category"
          dataKey="label"
          width={78}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">
                    {item.payload.label}
                  </span>
                  <span className="font-medium tabular-nums">
                    {Number(value).toLocaleString()} ·{' '}
                    {item.payload.conversion}%
                  </span>
                </div>
              )}
              hideLabel
            />
          }
        />
        <Bar dataKey="candidates" radius={[0, 4, 4, 0]} barSize={22}>
          {data.map((entry, index) => (
            <Cell
              key={entry.stage}
              fill={`var(--chart-step-${index + 1})`}
            />
          ))}
          {/* Direct labels: the value is readable without hovering. */}
          <LabelList
            dataKey="candidates"
            position="right"
            offset={8}
            className="fill-foreground"
            fontSize={11}
            formatter={(value) => Number(value).toLocaleString()}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

/* -------------------------------------------------------------------------- */
/* Hires over time                                                             */
/* -------------------------------------------------------------------------- */

const hiresConfig = {
  hires: { label: 'Hires', color: 'var(--chart-1)' },
} satisfies ChartConfig

/**
 * One series. There used to be a "Target" line here too, but no backend
 * concept of a hiring target exists (no such feature has been built), so a
 * second series would mean fabricating a number rather than reading one —
 * dropped rather than faked.
 */
export function HiresOverTimeChart({ data }: { data: MonthlyHires[] }) {
  const lastIndex = data.length - 1

  return (
    <ChartContainer config={hiresConfig} className="h-[260px] w-full">
      <LineChart
        accessibilityLayer
        data={data}
        margin={{ left: 4, right: 28, top: 8, bottom: 4 }}
      >
        <CartesianGrid {...GRID} vertical={false} />
        <XAxis {...AXIS} dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis {...AXIS} width={28} tick={{ fontSize: 12 }} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          dataKey="hires"
          stroke="var(--color-hires)"
          strokeWidth={2}
          dot={{ r: 4, strokeWidth: 0, fill: 'var(--color-hires)' }}
          activeDot={{ r: 5 }}
        >
          {/* Direct-label the final point only — a number on every point is chaos. */}
          <LabelList
            content={(props) =>
              props.index === lastIndex ? (
                <text
                  x={Number(props.x) + 8}
                  y={Number(props.y) + 4}
                  fill="var(--color-hires)"
                  fontSize={11}
                  fontWeight={600}
                >
                  {props.value}
                </text>
              ) : null
            }
          />
        </Line>
      </LineChart>
    </ChartContainer>
  )
}

/* -------------------------------------------------------------------------- */
/* Hires by source                                                             */
/* -------------------------------------------------------------------------- */

const sourceConfig = {
  hires: { label: 'Hires', color: 'var(--chart-1)' },
} satisfies ChartConfig

/**
 * One series, one colour — sources have no natural order to encode.
 *
 * Horizontal bars, like the time-in-stage chart. Source names are wordy
 * ("Careers page"), and as x-axis ticks with `interval={0}` they collided once
 * the card dropped to phone width. A category axis gives each label its own
 * line and a fixed width, so the labels cannot overlap at any width.
 */
export function SourceChart({ data }: { data: SourceRow[] }) {
  return (
    <ChartContainer config={sourceConfig} className="h-[260px] w-full">
      <BarChart
        accessibilityLayer
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 44, top: 4, bottom: 4 }}
      >
        <CartesianGrid {...GRID} horizontal={false} />
        <XAxis type="number" dataKey="hires" hide />
        <YAxis
          {...AXIS}
          type="category"
          dataKey="source"
          width={88}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">Hires</span>
                  <span className="font-medium tabular-nums">
                    {value} of {item.payload.applicants.toLocaleString()}{' '}
                    applicants
                  </span>
                </div>
              )}
              hideLabel={false}
            />
          }
        />
        <Bar
          dataKey="hires"
          fill="var(--color-hires)"
          radius={[0, 4, 4, 0]}
          barSize={22}
        >
          <LabelList
            dataKey="hires"
            position="right"
            offset={8}
            className="fill-foreground"
            fontSize={11}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

/* -------------------------------------------------------------------------- */
/* Time in stage                                                               */
/* -------------------------------------------------------------------------- */

const durationConfig = {
  days: { label: 'Days', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function TimeInStageChart({ data }: { data: StageDuration[] }) {
  return (
    <ChartContainer config={durationConfig} className="h-[220px] w-full">
      <BarChart
        accessibilityLayer
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 44, top: 4, bottom: 4 }}
      >
        <CartesianGrid {...GRID} horizontal={false} />
        <XAxis type="number" dataKey="days" hide />
        <YAxis
          {...AXIS}
          type="category"
          dataKey="label"
          width={78}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar
          dataKey="days"
          fill="var(--color-days)"
          radius={[0, 4, 4, 0]}
          barSize={22}
        >
          <LabelList
            dataKey="days"
            position="right"
            offset={8}
            className="fill-foreground"
            fontSize={11}
            formatter={(value) => `${value}d`}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
