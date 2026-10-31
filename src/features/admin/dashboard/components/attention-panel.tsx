import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { cn } from '@/lib/utils'
import { SectionCard } from '@/components/section-card'
import type { AttentionItem } from '../data/dashboard'

type AttentionPanelProps = {
  items: AttentionItem[]
}

/**
 * Stalled candidates, reqs past target close date, and offers awaiting
 * approval — the things a recruiter can act on today. "Reqs past target close
 * date" from the original scope needs a target-close field the `Job` type
 * doesn't have yet, so it is left out rather than faked; see the note in the
 * context doc.
 */
export function AttentionPanel({ items }: AttentionPanelProps) {
  return (
    <SectionCard
      title="Needs attention"
      description="Nothing here moves on its own."
    >
      {items.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          Nothing needs attention right now.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={item.to}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent"
              >
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums',
                    item.urgent
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/12 dark:text-amber-300',
                  )}
                >
                  {item.count}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground/60"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
