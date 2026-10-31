import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * Segmented view switch — promoted out of `charts/chart-card.tsx`'s local
 * chart/table toggle once the candidate kanban/grid toggle became a second
 * consumer, same "shared across two call sites" rule that promoted
 * `SectionCard`/`PeoplePicker`/`JobCard`.
 */
export function ViewToggleGroup({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function ViewToggleOption({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-6 items-center justify-center rounded-md transition-colors',
        active
          ? 'bg-card text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}
