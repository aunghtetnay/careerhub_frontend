import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

/** Mirrors `MAX.candidateNote` on the API. */
export const NOTE_MAX = 2000

export type CandidateNote = {
  id: string
  candidateId: string
  authorId: string | null
  authorName: string
  body: string
  createdAt: string
  /** Whether the signed-in user wrote it — only the author may delete. */
  isMine: boolean
}

const notesKey = (candidateId: string) => ['candidate-notes', candidateId] as const

export function useCandidateNotes(candidateId: string, enabled = true) {
  return useQuery({
    queryKey: notesKey(candidateId),
    queryFn: () => apiFetch<CandidateNote[]>(`/candidates/${candidateId}/notes`),
    enabled: enabled && candidateId !== '',
  })
}

export function useCreateNote(candidateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) =>
      apiFetch<CandidateNote>(`/candidates/${candidateId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesKey(candidateId) })
      // A note bumps `lastActivity` server-side, so the grid is stale too.
      queryClient.invalidateQueries({ queryKey: ['candidates'] })
    },
  })
}

export function useDeleteNote(candidateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (noteId: string) =>
      apiFetch<void>(`/candidates/${candidateId}/notes/${noteId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKey(candidateId) }),
  })
}
