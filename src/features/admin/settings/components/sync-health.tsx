import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/data-table'
import { HRIS_TONE } from '@/features/admin/onboarding/components/hris-tone'
import { HRIS_SYNC_STATES, type HrisSync } from '@/features/admin/onboarding/api'

type SyncHealthProps = {
  counts: Record<HrisSync, number>
  total: number
}

/**
 * Headline counts for the HRIS connection, one per `hrisSync` state.
 *
 * Deliberately not `<StatTile>`: that tile is built around a period-over-period
 * delta, and there is no previous period here — inventing one would be a lie
 * dressed as a metric.
 */
export function SyncHealth({ counts, total }: SyncHealthProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {HRIS_SYNC_STATES.map((state) => (
        <Card key={state} className="gap-0 py-0">
          <CardContent className="p-4">
            <StatusBadge label={state} tone={HRIS_TONE[state]} />
            <p className="pt-2 text-2xl font-semibold tracking-tight">
              {counts[state]}
            </p>
            <p className="pt-1 text-[11px] text-muted-foreground">
              of {total} onboarding records
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
