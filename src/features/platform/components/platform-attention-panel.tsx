import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { SectionCard } from '@/components/section-card'
import { cn } from '@/lib/utils'
import type { AttentionItem, AttentionReason } from '../data/platform-dashboard'

/** Amber for someone waiting on the operator, red for a closed door. */
const REASON_STYLE: Record<AttentionReason, { mark: string; className: string }> = {
  AWAITING_APPROVAL: {
    mark: '!',
    className:
      'bg-amber-50 text-amber-700 dark:bg-amber-500/12 dark:text-amber-300',
  },
  MEMBERSHIP_REQUESTED: {
    mark: '$',
    className:
      'bg-amber-50 text-amber-700 dark:bg-amber-500/12 dark:text-amber-300',
  },
  SUSPENDED: {
    mark: '×',
    className: 'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300',
  },
  MEMBERSHIP_EXPIRED: {
    mark: '×',
    className: 'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300',
  },
}

/**
 * The operator's queue. An always-rendered card with an explicit empty
 * state, not a panel that disappears at zero.
 *
 * The empty state names the four rules. Testers reading a blank panel could
 * not tell whether it was working, and there was no way to find out from
 * the screen — the rules were only in the code.
 */
export function PlatformAttentionPanel({ items }: { items: AttentionItem[] }) {
  return (
    <SectionCard
      title="Needs attention"
      description="Companies waiting on you, or shut out of the product."
    >
      {items.length === 0 ? (
        <div className="text-[13px] text-muted-foreground">
          <p>Nothing needs attention right now.</p>
          <p className="pt-2 text-[11px]">
            Companies appear here when they are awaiting approval, have asked for a plan, are
            suspended, or their membership has lapsed.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map(({ company, reason, detail }) => (
            <li key={company.id}>
              <Link
                to={`/platform/companies/${company.id}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent"
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                    REASON_STYLE[reason].className,
                  )}
                >
                  {REASON_STYLE[reason].mark}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {company.companyName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">{detail}</p>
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
