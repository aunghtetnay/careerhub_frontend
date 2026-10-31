import { MapPin, Phone, Video } from 'lucide-react'
import type { InterviewMode } from '../api'

/**
 * Its own file rather than a local const in `interview-columns.tsx` — a
 * top-level binding holding component references (even non-JSX, like this
 * lookup map) trips `react-refresh/only-export-components` once that file
 * also exports a non-component (`createInterviewColumns`). Same fix
 * `STATUS_TONE`'s extraction already applied for the same underlying rule.
 */
export const MODE_ICON: Record<InterviewMode, typeof Video> = {
  Video,
  'On-site': MapPin,
  Phone,
}
