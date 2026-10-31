import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/section-card'
import { StatusBadge } from '@/components/data-table'
import { STAGE_TONE } from '@/features/admin/candidates/components/stage-tone'
import type { StageCount } from '../data/dashboard'

const BAR_TONE: Record<string, string> = {
  neutral: 'bg-muted-foreground/40',
  info: 'bg-blue-500',
  accent: 'bg-violet-500',
  warning: 'bg-amber-500',
  success: 'bg-emerald-500',
  danger: 'bg-rose-500',
}

/**
 * Applied → screening → interview → offer, plus the two terminal stages
 * (Hired, Rejected) shown without a share bar — they have left the active
 * pipeline, so a percentage of it would misstate them.
 */
export function PipelinePanel({ stages }: { stages: StageCount[] }) {
  return (
    <SectionCard
      title="Pipeline by stage"
      description="Where active applications sit right now."
      action={
        <Button asChild variant="ghost" size="sm" className="text-[13px]">
          <Link to="/admin/candidates">
            Open pipeline
            <ArrowRight />
          </Link>
        </Button>
      }
    >
      <ul className="flex flex-col gap-3">
        {stages.map(({ stage, label, count, share }) => (
          <li key={stage} className="flex items-center gap-3">
            <div className="w-28 shrink-0">
              <StatusBadge label={label} tone={STAGE_TONE[stage]} />
            </div>
            <div className="h-1.5 min-w-0 flex-1 rounded-full bg-muted">
              {share > 0 && (
                <div
                  className={cn(
                    'h-full rounded-full',
                    BAR_TONE[STAGE_TONE[stage]],
                  )}
                  style={{ width: `${Math.max(share * 100, 4)}%` }}
                />
              )}
            </div>
            <span className="w-6 shrink-0 text-right text-[13px] font-medium tabular-nums">
              {count}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}
