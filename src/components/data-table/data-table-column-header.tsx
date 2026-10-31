import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'

import { cn } from '@/lib/utils'
/**
 * Only the sorting API is needed here. Typed structurally rather than as
 * `Column<F, TData, TValue>` because TanStack's column type is invariant in its
 * value type — a `Column<…, string>` will not fit a `Column<…, unknown>` slot,
 * so a generic prop would force a cast at every column definition.
 */
type SortableColumn = {
  getCanSort: () => boolean
  getIsSorted: () => false | 'asc' | 'desc'
  getToggleSortingHandler: () => ((event: unknown) => void) | undefined
}

type DataTableColumnHeaderProps = {
  column: SortableColumn
  title: string
  /** Small leading icon, echoing the column-type glyphs in the reference UI. */
  icon?: ReactNode
  className?: string
}

/**
 * Header cell that turns into a sort toggle when the column allows sorting.
 * A plain label otherwise, so non-sortable columns do not look interactive.
 */
export function DataTableColumnHeader({
  column,
  title,
  icon,
  className,
}: DataTableColumnHeaderProps) {
  const label = (
    <>
      {icon && <span className="text-muted-foreground/70">{icon}</span>}
      {title}
    </>
  )

  if (!column.getCanSort()) {
    return (
      <span className={cn('flex items-center gap-1.5', className)}>{label}</span>
    )
  }

  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        '-mx-1.5 flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        className,
      )}
      aria-label={`Sort by ${title}`}
    >
      {label}
      {sorted === 'asc' ? (
        <ArrowUp className="size-3.5" />
      ) : sorted === 'desc' ? (
        <ArrowDown className="size-3.5" />
      ) : (
        <ChevronsUpDown className="size-3.5 opacity-40" />
      )}
    </button>
  )
}
