import { daysBetween } from '@/lib/utils'

/**
 * Same small local formatter pattern every admin grid/panel already uses
 * (`interview-columns.tsx`, `dashboard/components/format.ts`, …) rather than
 * one shared formatter file — each feature keeps its own.
 */
const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatDate(iso: string): string {
  return dayFormatter.format(new Date(iso))
}

/** "10:00 – 10:45", derived from the start time plus the duration. */
export function timeRange(startIso: string, durationMins: number): string {
  const start = new Date(startIso)
  const end = new Date(start.getTime() + durationMins * 60_000)
  return `${timeFormatter.format(start)} – ${timeFormatter.format(end)}`
}

/** Forward-looking label for a countdown, e.g. an offer's expiry: "Today",
 * "Tomorrow", "in 12 days", or "Expired" once it's in the past. */
export function daysUntilLabel(iso: string, now: Date): string {
  const offset = daysBetween(now, new Date(iso))
  if (offset < 0) return 'Expired'
  if (offset === 0) return 'Today'
  if (offset === 1) return 'Tomorrow'
  return `in ${offset} days`
}

/**
 * An offer's pay, in the currency the offer actually carries.
 *
 * Both offer screens used to print `$${baseSalary / 1000}k` regardless, so
 * an offer of 2,000,000 MMK read as "$2000k" — two million dollars. Jobs
 * are posted in kyat by default here; the dollar sign was never ours to
 * assume.
 *
 * Kyat are shown in full rather than abbreviated: "MMK 2,000,000" is how
 * the amount is said and written locally, where "MMK 2,000k" is not.
 */
export function formatOfferPay(amount: number, currency: string): string {
  if (currency === 'MMK') {
    return `MMK ${new Intl.NumberFormat('en-US').format(amount)}`
  }
  const symbol = currency === 'USD' ? '$' : `${currency} `
  return amount >= 10_000
    ? `${symbol}${Math.round(amount / 1000)}k`
    : `${symbol}${new Intl.NumberFormat('en-US').format(amount)}`
}
