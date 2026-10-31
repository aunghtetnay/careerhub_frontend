import { Lock, type LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export type SettingsSectionId = 'company' | 'team' | 'stages' | 'membership'

export type SettingsNavItem = {
  id: SettingsSectionId
  title: string
  icon: LucideIcon
  /** Rendered beside the title — a padlock on a section the company's
   * membership does not cover. The item stays clickable: hiding it would
   * leave someone wondering where Team went, where a lock explains it. */
  locked?: boolean
}

type SettingsNavProps = {
  items: SettingsNavItem[]
  value: SettingsSectionId
  onChange: (value: SettingsSectionId) => void
}

/**
 * Section rail for the settings screen — a vertical list on wide screens, a
 * horizontal scrolling strip on narrow ones. Same active treatment as
 * `<ViewTabs>` so the two chrome strips read as one system.
 */
export function SettingsNav({ items, value, onChange }: SettingsNavProps) {
  return (
    <nav
      aria-label="Settings sections"
      className="flex gap-1 overflow-x-auto pb-1 lg:w-56 lg:shrink-0 lg:flex-col lg:self-start lg:overflow-visible lg:pb-0"
    >
      {items.map((item) => {
        const isActive = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors lg:w-full',
              isActive
                ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            <item.icon aria-hidden className="size-4 shrink-0" />
            <span className="flex-1 text-left">{item.title}</span>
            {item.locked && <Lock aria-hidden className="size-3.5 shrink-0 opacity-60" />}
          </button>
        )
      })}
    </nav>
  )
}
