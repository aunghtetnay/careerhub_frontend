import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'

/** Mirrors `MAX.scorecardNotes` on the API. */
export const SCORECARD_NOTES_MAX = 2000

export const RECOMMENDATIONS = ['Strong yes', 'Yes', 'No', 'Strong no'] as const
export type Recommendation = (typeof RECOMMENDATIONS)[number]

// SCREAMING_SNAKE on the wire, same rule every other enum on this API
// follows — a value with a space can't be a Prisma enum identifier.
const recommendationMap = createEnumMap<string, Recommendation>([
  ['STRONG_YES', 'Strong yes'],
  ['YES', 'Yes'],
  ['NO', 'No'],
  ['STRONG_NO', 'Strong no'],
])

export type Scorecard = {
  id: string
  interviewId: string
  authorId: string | null
  authorName: string
  rating: number
  recommendation: Recommendation
  notes: string
  createdAt: string
  /** Whether the signed-in user wrote it — only the author may edit or
   * remove. A second submission by the same author edits the first. */
  isMine: boolean
}

type WireScorecard = Omit<Scorecard, 'recommendation'> & { recommendation: string }

const fromWire = (row: WireScorecard): Scorecard => ({
  ...row,
  recommendation: recommendationMap.toFe(row.recommendation),
})

const key = (interviewId: string) => ['scorecards', interviewId] as const

export function useScorecards(interviewId: string, enabled = true) {
  return useQuery({
    queryKey: key(interviewId),
    queryFn: () =>
      apiFetch<WireScorecard[]>(`/interviews/${interviewId}/scorecards`).then((rows) =>
        rows.map(fromWire),
      ),
    enabled: enabled && interviewId !== '',
  })
}

export function useSubmitScorecard(interviewId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { rating: number; recommendation: Recommendation; notes: string }) =>
      apiFetch<WireScorecard>(`/interviews/${interviewId}/scorecards`, {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          recommendation: recommendationMap.toWire(input.recommendation),
        }),
      }).then(fromWire),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(interviewId) })
      // The submitted count lives on the interview row the grid reads.
      queryClient.invalidateQueries({ queryKey: ['interviews'] })
    },
  })
}

export function useDeleteScorecard(interviewId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scorecardId: string) =>
      apiFetch<void>(`/interviews/${interviewId}/scorecards/${scorecardId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(interviewId) })
      queryClient.invalidateQueries({ queryKey: ['interviews'] })
    },
  })
}
