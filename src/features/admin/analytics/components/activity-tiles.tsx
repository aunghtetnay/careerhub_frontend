import { StatTile } from '@/components/charts/stat-tile'
import { Skeleton } from '@/components/ui/skeleton'
import type { AnalyticsSummary, Change } from '../data/summary-api'

/**
 * "What happened in this period", as four headline numbers.
 *
 * Deliberately separated from the funnel below it, and labelled so the
 * difference is visible: these count events *inside* the window, while the
 * funnel follows the people who applied in it wherever they went
 * afterwards. An offer sent this month to someone who applied last year is
 * in the Offers tile and not in the funnel's Offer step. Without the two
 * headings saying so, that gap reads as a bug.
 */
function tile(label: string, change: Change, higherIsBetter = true) {
  const delta = change.current - change.previous
  return {
    key: label,
    label,
    value: change.current.toLocaleString(),
    delta,
    deltaLabel: `${Math.abs(delta).toLocaleString()} ${delta < 0 ? 'fewer' : 'more'}`,
    higherIsBetter,
  }
}

export function ActivityTiles({
  summary,
  isLoading,
  isError,
}: {
  summary: AnalyticsSummary | undefined
  isLoading: boolean
  /** Rendered as an error, not as more loading. Without this the failure
   * case fell through to the skeletons below and sat there: a request that
   * had already failed looked exactly like one still in flight, so the
   * screen said "nearly there" forever and gave nobody — user or
   * developer — anything to go on. */
  isError?: boolean
}) {
  if (isError) {
    return (
      <p className="text-[13px] text-destructive">
        Couldn't load these figures. Try reloading the page.
      </p>
    )
  }

  if (isLoading || !summary) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 w-full" />
        ))}
      </div>
    )
  }

  const tiles =
    summary.scope === 'platform'
      ? [
          tile('New companies', summary.newCompanies ?? { current: 0, previous: 0 }),
          tile('Applications', summary.applied),
          tile('Offers sent', summary.offersSent),
          tile('Hires', summary.hires),
        ]
      : [
          tile('Applied', summary.applied),
          tile('Interviewed', summary.interviewed),
          tile('Offers sent', summary.offersSent),
          tile('Hires', summary.hires),
        ]

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(({ key, ...props }) => (
          <StatTile key={key} {...props} />
        ))}
      </div>
      <ActivityFootnotes summary={summary} />
    </>
  )
}

/**
 * The qualifications that make the tiles above reconcilable against the
 * rest of the product.
 *
 * `untimestampedOffers` in particular: offers that went out before the app
 * recorded *when* they went out cannot appear in any period, so the Offers
 * tile is legitimately lower than the offers list. Saying so is the
 * difference between a number people trust and one they quietly stop
 * believing.
 */
function ActivityFootnotes({ summary }: { summary: AnalyticsSummary }) {
  const notes: string[] = []

  if (summary.acceptRatePct.current !== null) {
    notes.push(
      `${summary.acceptRatePct.current}% of answered offers were accepted (${summary.offersAccepted.current} of ${summary.offersAccepted.current + summary.offersDeclined.current}).`,
    )
  }
  if (summary.timeToDecide) {
    notes.push(
      `Candidates took a median of ${summary.timeToDecide.medianDays} days to answer, across ${summary.timeToDecide.samples} ${summary.timeToDecide.samples === 1 ? 'offer' : 'offers'}.`,
    )
  }
  if (summary.offersExpired.current > 0 || summary.offersWithdrawn.current > 0) {
    notes.push(
      `${summary.offersExpired.current} expired and ${summary.offersWithdrawn.current} were withdrawn — neither counts toward the accept rate, because nobody answered them.`,
    )
  }
  if (summary.untimestampedOffers > 0) {
    notes.push(
      `${summary.untimestampedOffers} older ${summary.untimestampedOffers === 1 ? 'offer predates' : 'offers predate'} send-date tracking and cannot be counted in any period.`,
    )
  }

  if (notes.length === 0) return null

  return (
    <ul className="pt-3 text-[12px] leading-relaxed text-muted-foreground">
      {notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  )
}
