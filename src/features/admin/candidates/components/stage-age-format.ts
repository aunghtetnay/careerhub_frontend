const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/**
 * "3d", "12d", "5h". Deliberately terse — this appears on every row and
 * every kanban card, where a full phrase would crowd out the name.
 */
export function formatDuration(ms: number): string {
  if (ms < HOUR) return '<1h'
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`
  return `${Math.floor(ms / DAY)}d`
}

/**
 * Thresholds, not a gradient: a recruiter scanning a board needs "is this
 * one stale" answered at a glance, and a continuously shifting colour
 * answers nothing. Fourteen days in one stage is the point at which a
 * candidate is usually being forgotten rather than considered.
 *
 * `muted` covers the stages where age is not a signal — a full Applied
 * inbox is normal, and colouring it red would make the first column shout;
 * Hired and Rejected are finished, so their age means nothing.
 */
export function stageAgeTone(ms: number, ageIsSignal: boolean): string {
  if (!ageIsSignal) return 'text-muted-foreground'
  if (ms >= 14 * DAY) return 'text-red-700 dark:text-red-400'
  if (ms >= 7 * DAY) return 'text-amber-700 dark:text-amber-400'
  return 'text-muted-foreground'
}

/** The stages where "how long has this been here" is worth flagging. */
export function stageAgeIsSignal(stage: string): boolean {
  return stage !== 'Applied' && stage !== 'Hired' && stage !== 'Rejected'
}
