/**
 * Bridges the interview forms' two local fields — a date (`2026-12-01`) and a
 * time (`10:00`), both on the recruiter's own clock — and the instant the API
 * stores.
 *
 * Sending them concatenated (`2026-12-01T10:00:00`) drops the timezone, and
 * the API, whose container runs in UTC, reads that as 10:00 **UTC**. The
 * browser then renders the stored instant back in local time, so a slot
 * picked at 10:00 in Yangon reappeared as 16:30 — the same offset applied
 * once, in one direction only.
 *
 * `new Date('2026-12-01T10:00:00')` — a date-time with no offset — is parsed
 * as LOCAL time by every modern engine, so one `toISOString()` yields the real
 * instant. `splitInstant` is the exact inverse, for prefilling the same two
 * fields from a stored value.
 */
export function toInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString()
}

export function splitInstant(iso: string): { date: string; time: string } {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return { date: '', time: '' }

  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
  }
}
