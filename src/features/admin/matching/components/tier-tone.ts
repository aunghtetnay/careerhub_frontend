import type { StatusTone } from '@/components/data-table'
import type { MatchTier } from '../data/matching'

/** Same per-field tone map pattern as `candidates/components/stage-tone.ts` —
 * `TIER_BAR` is the matching fill colour for the little score bar, kept next
 * to `TIER_TONE` so the badge and the bar never disagree about what colour a
 * tier is. */
export const TIER_TONE: Record<MatchTier, StatusTone> = {
  'Strong match': 'success',
  'Good match': 'accent',
  'Fair match': 'warning',
}

export const TIER_BAR: Record<MatchTier, string> = {
  'Strong match': 'bg-emerald-500',
  'Good match': 'bg-violet-500',
  'Fair match': 'bg-amber-500',
}
