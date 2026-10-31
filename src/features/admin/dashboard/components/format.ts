import { daysBetween } from '../data/dashboard'

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

export const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/**
 * Forward-looking label: "Today", "Tomorrow", otherwise "Mon 21 Sep".
 *
 * Naming the near days matters more than the date itself — "Today" is what a
 * recruiter scans for, and a bare date makes them do the arithmetic.
 */
export function dayLabel(date: Date, now: Date): string {
  const offset = daysBetween(now, date)
  if (offset === 0) return 'Today'
  if (offset === 1) return 'Tomorrow'
  return dayFormatter.format(date)
}

/** Backward-looking label for an activity feed: "Yesterday", "3 days ago". */
export function agoLabel(date: Date, now: Date): string {
  const offset = daysBetween(date, now)
  if (offset <= 0) return 'Today'
  if (offset === 1) return 'Yesterday'
  if (offset < 7) return `${offset} days ago`
  return dayFormatter.format(date)
}
