import type { PlanUsage } from '@/features/admin/companies/api'

/**
 * "2 of 3 seats used". Shown *before* someone hits the limit, because a
 * quota discovered only by being refused is a quota that reads as a bug.
 *
 * Renders nothing when the limit is null (Enterprise) — there is no quota to
 * report, and "3 of unlimited" is noise.
 */
export function PlanUsageNote({
  usage,
  noun,
  plan,
}: {
  usage: PlanUsage | undefined
  /** Singular; pluralised here. */
  noun: string
  plan: string
}) {
  if (!usage || usage.limit === null) return null

  const remaining = Math.max(0, usage.limit - usage.used)
  const atLimit = remaining === 0

  return (
    <span className={atLimit ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}>
      {usage.used} of {usage.limit} {noun}
      {usage.limit === 1 ? '' : 's'} used
      {atLimit && ` · ${plan} limit reached`}
    </span>
  )
}
