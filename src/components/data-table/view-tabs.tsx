import { cn } from '@/lib/utils'

export type ViewTab<TValue extends string> = {
  value: TValue
  /** Omit when the number is not known — a tab whose contents come from a
   * different request should show no count rather than the wrong one. */
  count?: number
  /** Display text, when it should differ from `value` itself — e.g. a
   * per-company renamed pipeline stage, where `value` stays the canonical
   * key filtering is keyed on. Defaults to `value`. */
  label?: string
}

type ViewTabsProps<TValue extends string> = {
  tabs: ViewTab<TValue>[]
  value: TValue
  onChange: (value: TValue) => void
  /** Describes the group for screen readers, e.g. "Filter jobs by status". */
  label: string
}

/**
 * Coarse view switcher above a grid — the saved-view strip from the reference UI.
 * It pre-filters the rows before the table sees them, so it is independent of
 * the toolbar's column filters and both can be used together.
 */
export function ViewTabs<TValue extends string>({
  tabs,
  value,
  onChange,
  label,
}: ViewTabsProps<TValue>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex flex-wrap items-center gap-1 pb-3"
    >
      {tabs.map((tab) => {
        const isActive = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
              isActive
                ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {tab.label ?? tab.value}
            {tab.count !== undefined && (
              <span
                className={cn(
                  'rounded px-1 text-[11px] tabular-nums',
                  isActive
                    ? 'bg-muted text-muted-foreground'
                    : 'text-muted-foreground/70',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
