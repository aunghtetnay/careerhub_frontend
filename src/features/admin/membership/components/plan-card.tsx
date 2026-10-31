import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { MembershipPlan } from '../api'

type PlanCardProps = {
  plan: MembershipPlan
  selected: boolean
  onSelect: () => void
}

function formatPrice(plan: MembershipPlan): string {
  // Null price means the plan is quoted, not listed. "Free" would be a
  // very different promise, so the two must not collapse into one display.
  if (plan.price === null) return 'Contact us'
  if (plan.price === 0) return 'Included'
  return `${plan.price.toLocaleString('en-US')} ${plan.currency}`
}

/**
 * One plan, selectable. A `<label>` wrapping a real radio input rather than
 * a clickable `<div>`: it gives keyboard support, arrow-key movement between
 * plans and screen-reader semantics for free, and makes "only one at a time"
 * the browser's job instead of ours.
 */
export function PlanCard({ plan, selected, onSelect }: PlanCardProps) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors',
        selected ? 'border-foreground/40 ring-1 ring-foreground/20' : 'hover:bg-muted/30',
      )}
    >
      {plan.recommended && (
        <span className="absolute -top-2 right-4 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-medium text-background">
          Recommended
        </span>
      )}

      <span className="flex items-start gap-3">
        <input
          type="radio"
          name="membership-plan"
          className="mt-1 accent-foreground"
          checked={selected}
          onChange={onSelect}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[14px] font-semibold">{plan.name}</span>
          <span className="text-[12.5px] text-muted-foreground">{plan.description}</span>
        </span>
      </span>

      <span className="flex items-baseline gap-1.5 pl-7">
        <span className="text-xl font-semibold tracking-tight">{formatPrice(plan)}</span>
        {plan.billingPeriod && plan.price !== null && (
          <span className="text-[12px] text-muted-foreground">/ {plan.billingPeriod}</span>
        )}
      </span>

      <ul className="flex flex-col gap-1.5 pl-7">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-[12.5px]">
            <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </label>
  )
}
