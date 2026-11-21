/**
 * The reporting window every analytics screen is scoped by.
 *
 * **Named periods are resolved here, in the browser, and sent to the API as
 * two absolute instants.** The API deliberately has no concept of "this
 * year": Myanmar is UTC+06:30, so a calendar year computed on the server in
 * UTC starts six and a half hours late and files everyone who applied on
 * the morning of January 1st under the previous year. The browser is the
 * only part of the system that knows the viewer's timezone, so it is the
 * only part that can turn a name into an instant correctly.
 *
 * The `Date` constructors below are the local-time ones (`new Date(y, m, d)`,
 * not `Date.UTC`) precisely for that reason — `toISOString()` then converts
 * to UTC for the wire, which is the right instant rather than the right
 * digits.
 *
 * Half-open: `from` inclusive, `to` exclusive, matching the API.
 */

export const PERIOD_PRESETS = [
  'This year',
  'Last year',
  'This quarter',
  'Last quarter',
  'This month',
  'Last 30 days',
  'Last 90 days',
  'Last 12 months',
  'Custom range',
] as const

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]

export const DEFAULT_PRESET: PeriodPreset = 'This year'

export type ReportingPeriod = {
  preset: PeriodPreset
  from: Date
  to: Date
}

const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * `to` for an open-ended preset is *now*, not the end of the calendar
 * period.
 *
 * Sending the end of December for "This year" would be defensible, but it
 * makes the period-over-period comparison read as a decline all year: the
 * API measures the comparison window against the elapsed part, and an
 * eleven-month "this year" against a twelve-month "last year" is not a
 * comparison anybody meant to ask for. Ending at now says what is actually
 * being counted.
 */
function openEnded(from: Date, now: Date): { from: Date; to: Date } {
  return { from, to: now }
}

export function resolvePreset(preset: PeriodPreset, now: Date = new Date()): { from: Date; to: Date } {
  const year = now.getFullYear()
  const quarter = Math.floor(now.getMonth() / 3)

  switch (preset) {
    case 'This year':
      return openEnded(new Date(year, 0, 1), now)
    case 'Last year':
      // The only closed preset: last year is over, so it runs to its own
      // end rather than to now.
      return { from: new Date(year - 1, 0, 1), to: new Date(year, 0, 1) }
    case 'This quarter':
      return openEnded(new Date(year, quarter * 3, 1), now)
    case 'Last quarter':
      return { from: new Date(year, (quarter - 1) * 3, 1), to: new Date(year, quarter * 3, 1) }
    case 'This month':
      return openEnded(new Date(year, now.getMonth(), 1), now)
    case 'Last 30 days':
      return openEnded(new Date(now.getTime() - 30 * DAY_MS), now)
    case 'Last 90 days':
      return openEnded(new Date(now.getTime() - 90 * DAY_MS), now)
    case 'Last 12 months':
      return openEnded(new Date(year - 1, now.getMonth(), now.getDate()), now)
    case 'Custom range':
      // Nothing to resolve — a custom range carries its own dates. Falling
      // back to the default keeps this total rather than throwing on a
      // state the UI should not be able to reach.
      return resolvePreset(DEFAULT_PRESET, now)
  }
}

/**
 * A custom range chosen from a calendar. The end date a person picks means
 * "include that whole day", so `to` is the start of the following one —
 * otherwise picking the 30th silently excludes everything that happened on
 * the 30th.
 */
export function customRange(from: Date, to: Date): { from: Date; to: Date } {
  const start = startOfDay(from)
  const end = new Date(startOfDay(to).getTime() + DAY_MS)
  return { from: start, to: end }
}

/** The query string both analytics endpoints take. */
export function periodQuery(period: { from: Date; to: Date }): string {
  return `from=${encodeURIComponent(period.from.toISOString())}&to=${encodeURIComponent(period.to.toISOString())}`
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** How the chosen window reads in prose, for a chart's own description —
 * "1 Jan 2026 – 22 Nov 2026". The exclusive `to` is shown as the last day
 * actually included, because an end date a day past what the numbers cover
 * is the kind of detail that makes people distrust a report. */
export function formatPeriod(period: { from: Date; to: Date }): string {
  const lastIncluded = new Date(period.to.getTime() - 1)
  return `${DATE_FORMAT.format(period.from)} – ${DATE_FORMAT.format(lastIncluded)}`
}

/** Round-trips through the URL, so a filtered report can be linked to. */
export function periodFromParams(params: URLSearchParams, now: Date = new Date()): ReportingPeriod {
  const preset = PERIOD_PRESETS.find((option) => option === params.get('period'))
  const from = params.get('from')
  const to = params.get('to')

  if (preset === 'Custom range' && from && to) {
    const parsedFrom = new Date(from)
    const parsedTo = new Date(to)
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      return { preset, from: parsedFrom, to: parsedTo }
    }
  }

  const resolved = preset && preset !== 'Custom range' ? preset : DEFAULT_PRESET
  return { preset: resolved, ...resolvePreset(resolved, now) }
}
