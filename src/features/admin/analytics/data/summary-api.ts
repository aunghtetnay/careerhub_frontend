import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { periodQuery } from '@/lib/reporting-period'

/**
 * `GET /analytics/summary` — "what happened in this period", each figure
 * beside the same figure from the period before it.
 *
 * **Event-dated, unlike the funnel.** `GET /analytics/pipeline` follows the
 * people who *applied* in the window wherever they go afterwards; this
 * counts what occurred inside the window whenever the person first
 * appeared. An offer sent this month to someone who applied last year is in
 * this report and not in that cohort. The two Offer numbers will therefore
 * differ, and the screen says so rather than leaving it to be discovered.
 */
export type Change = { current: number; previous: number }

export type AnalyticsSummary = {
  from: string
  to: string
  days: number
  previousFrom: string
  previousTo: string
  scope: 'company' | 'platform'

  applied: Change
  interviewed: Change
  offersSent: Change
  offersAccepted: Change
  offersDeclined: Change
  offersExpired: Change
  offersWithdrawn: Change
  hires: Change
  rejections: Change
  /** Platform scope only. */
  newCompanies?: Change

  /** Accepted as a share of offers actually answered. `null` when nothing
   * was answered — a 0% there would read as total failure rather than as
   * no data. */
  acceptRatePct: { current: number | null; previous: number | null }
  timeToDecide: { medianDays: number; samples: number } | null
  /** Offers sent before the app recorded send dates, so absent from
   * `offersSent` for every period. Shown as a footnote rather than hidden,
   * so the figure reconciles against the offers list. */
  untimestampedOffers: number
}

type Period = { from: Date; to: Date }

/**
 * `companyId` is optional on purpose: a platform operator omitting it asks
 * about the whole estate. A `STAFF` caller always gets their own company
 * whatever is passed, so the frontend never has to send it for them.
 */
export function useAnalyticsSummary(period: Period, companyId?: string) {
  const query = companyId
    ? `${periodQuery(period)}&companyId=${encodeURIComponent(companyId)}`
    : periodQuery(period)

  return useQuery({
    queryKey: ['analytics-summary', companyId ?? 'platform', period.from.toISOString(), period.to.toISOString()] as const,
    queryFn: () => apiFetch<AnalyticsSummary>(`/analytics/summary?${query}`),
  })
}
