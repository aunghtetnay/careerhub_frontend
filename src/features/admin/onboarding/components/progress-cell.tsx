import { cn } from '@/lib/utils'

/**
 * Its own file rather than a local component in `hire-columns.tsx` — a file
 * that also exports a non-component (`createHireColumns`) can't define a
 * local component too without tripping `react-refresh/only-export-components`.
 * `HireSummarySheet` is a second consumer, same "x/y" treatment scorecards
 * and approvals already use elsewhere.
 */
export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <span
      className={cn(
        'tabular-nums',
        done === total ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {done}/{total}
    </span>
  )
}
