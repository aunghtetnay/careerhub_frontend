import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export const NOTIFICATION_KINDS = [
  'APPLICATION_RECEIVED',
  'STAGE_CHANGED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_SLOTS_PROPOSED',
  'INTERVIEW_RESCHEDULED',
  'INTERVIEW_CANCELLED',
  'OFFER_EXTENDED',
  'OFFER_WITHDRAWN',
] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

export type Notification = {
  id: string
  kind: NotificationKind
  title: string
  body: string
  link: string | null
  /** Null while unread. */
  readAt: string | null
  createdAt: string
}

const notificationsKey = ['portal-notifications'] as const
const unreadKey = ['portal-notifications', 'unread'] as const

/**
 * Polled rather than pushed: the API has no socket, and a candidate's
 * notifications change on a recruiter's schedule, not theirs. Thirty seconds
 * is frequent enough that the badge is never meaningfully stale and cheap
 * enough that an idle tab costs two requests a minute.
 */
const POLL_MS = 30_000

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () => apiFetch<Notification[]>('/portal/notifications'),
    enabled,
    refetchInterval: POLL_MS,
  })
}

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: unreadKey,
    queryFn: () => apiFetch<{ count: number }>('/portal/notifications/unread-count'),
    enabled,
    refetchInterval: POLL_MS,
    select: (data) => data.count,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<Notification>(`/portal/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationsKey })
    },
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<{ updated: number }>('/portal/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationsKey })
    },
  })
}
