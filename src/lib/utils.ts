/**
 * Project-wide utilities.
 *
 * `cn` merges Tailwind classes so later ones win over conflicting earlier ones.
 * It ships as its own package (shadcn's compiled clsx + tailwind-merge), and the
 * generated components in `components/ui` import it directly from `"cn"`.
 * It is re-exported here so `@/lib/utils` works too — both paths are the same
 * function, and new shared helpers belong in this file.
 */
export { cn } from 'cn'

/**
 * Parses `2026-09-18` or `2026-09-18T10:30:00` as a **local** date.
 *
 * `new Date('2026-09-18')` is parsed as UTC midnight, which lands on the
 * previous day anywhere behind UTC. Started life in the admin dashboard (the
 * first screen that needed date arithmetic instead of just formatting a
 * string for display); promoted here once the seeker portal became a second
 * consumer, so both read the same fix rather than each carrying their own copy.
 */
export function parseLocal(value: string): Date {
  const [datePart, timePart] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = (timePart ?? '').split(':').map(Number)
  return new Date(year, month - 1, day, hours || 0, minutes || 0)
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Whole days from `from` to `to`, ignoring the time of day. Past is negative. */
export function daysBetween(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime()
  return Math.round(ms / 86_400_000)
}

export function isSameDay(a: Date, b: Date): boolean {
  return daysBetween(a, b) === 0
}
