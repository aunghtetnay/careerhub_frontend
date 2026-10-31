import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'

type StatTileProps = {
  label: string
  /** Pre-formatted, e.g. "28 days" or "82%". */
  value: string
  delta: number
  deltaLabel: string
  /** Time-to-hire falling is good; accept rate falling is not. */
  higherIsBetter: boolean
  caption?: string
}

/**
 * A single headline number. When the story is one number, this is the chart —
 * a one-bar bar chart is not.
 *
 * The delta never relies on colour alone: it always ships an arrow icon and a
 * worded label beside it.
 */
export function StatTile({
  label,
  value,
  delta,
  deltaLabel,
  higherIsBetter,
  caption,
}: StatTileProps) {
  const isFlat = delta === 0
  const isGood = higherIsBetter ? delta > 0 : delta < 0
  const Icon = isFlat ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        {/* Proportional figures on purpose — tabular-nums makes large numbers
            look loose. Tabular is for columns that align vertically. */}
        <p className="pt-1.5 text-2xl font-semibold tracking-tight">{value}</p>
        <div className="flex items-center gap-1.5 pt-2">
          <span
            className={cn(
              'flex items-center gap-0.5 text-[11px] font-medium',
              isFlat
                ? 'text-muted-foreground'
                : isGood
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400',
            )}
          >
            <Icon aria-hidden className="size-3.5" />
            {isFlat ? 'No change' : deltaLabel}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {caption ?? 'vs previous period'}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
