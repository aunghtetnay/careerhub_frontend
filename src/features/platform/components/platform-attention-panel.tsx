import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { SectionCard } from '@/components/section-card'
import type { Company } from '@/features/admin/companies/api'

/**
 * Same shape as the admin dashboard's `AttentionPanel` — an always-rendered
 * card with an explicit empty state, not a panel that disappears at zero.
 * Suspended is the one platform-level state that actually needs a human to
 * look at it (their hiring team has no `/admin` access until reversed).
 */
export function PlatformAttentionPanel({ companies }: { companies: Company[] }) {
  return (
    <SectionCard
      title="Needs attention"
      description="Suspended companies — their hiring team is locked out until reactivated."
    >
      {companies.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          No companies are suspended right now.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {companies.map((company) => (
            <li key={company.id}>
              <Link
                to={`/platform/companies/${company.id}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/12 dark:text-rose-300">
                  !
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {company.companyName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Suspended · {company.plan} plan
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
