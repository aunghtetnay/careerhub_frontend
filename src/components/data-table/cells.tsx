import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * Presentational building blocks for grid cells. Domain-agnostic on purpose —
 * the candidate, offer, and interview tables will reuse these rather than
 * inventing their own badge and avatar styling.
 */

/* -------------------------------------------------------------------------- */
/* Entity logo                                                                 */
/* -------------------------------------------------------------------------- */

const LOGO_GRADIENTS = [
  'from-violet-500 to-fuchsia-500',
  'from-sky-500 to-cyan-400',
  'from-emerald-500 to-teal-400',
  'from-amber-500 to-orange-400',
  'from-rose-500 to-pink-400',
  'from-indigo-500 to-blue-400',
  'from-lime-500 to-green-500',
  'from-red-500 to-orange-500',
]

/** Deterministic index so the same entity always gets the same colour. */
function hashIndex(seed: string, buckets: number) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash % buckets
}

export function EntityLogo({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  const gradient = LOGO_GRADIENTS[hashIndex(name, LOGO_GRADIENTS.length)]
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-[7px] bg-gradient-to-br text-[10px] font-semibold text-white shadow-sm',
        gradient,
        className,
      )}
    >
      {initials}
    </span>
  )
}

/* -------------------------------------------------------------------------- */
/* Tag pill                                                                    */
/* -------------------------------------------------------------------------- */

const TAG_TONES = [
  'bg-blue-50 text-blue-700 dark:bg-blue-500/12 dark:text-blue-300',
  'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-300',
  'bg-amber-50 text-amber-700 dark:bg-amber-500/12 dark:text-amber-300',
  'bg-violet-50 text-violet-700 dark:bg-violet-500/12 dark:text-violet-300',
  'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300',
  'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/12 dark:text-cyan-300',
] as const

/** Soft coloured pill, coloured by label so a tag keeps its colour everywhere. */
export function TagPill({ label }: { label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap',
        TAG_TONES[hashIndex(label, TAG_TONES.length)],
      )}
    >
      {label}
    </span>
  )
}

/** Renders up to `max` pills and collapses the rest into a "+n" chip. */
export function TagPillGroup({
  labels,
  max = 3,
}: {
  labels: string[]
  max?: number
}) {
  const shown = labels.slice(0, max)
  const overflow = labels.length - shown.length

  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((label) => (
        <TagPill key={label} label={label} />
      ))}
      {overflow > 0 && (
        <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[11px] leading-4 font-medium text-muted-foreground">
          +{overflow}
        </span>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Status badge                                                                */
/* -------------------------------------------------------------------------- */

export type StatusTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'info'
  | 'accent'

const STATUS_TONES: Record<StatusTone, { chip: string; dot: string }> = {
  success: {
    chip: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/12 dark:text-emerald-300 dark:ring-emerald-400/20',
    dot: 'bg-emerald-500',
  },
  warning: {
    chip: 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-400/20',
    dot: 'bg-amber-500',
  },
  danger: {
    chip: 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/12 dark:text-rose-300 dark:ring-rose-400/20',
    dot: 'bg-rose-500',
  },
  info: {
    chip: 'bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/12 dark:text-blue-300 dark:ring-blue-400/20',
    dot: 'bg-blue-500',
  },
  accent: {
    chip: 'bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-500/12 dark:text-violet-300 dark:ring-violet-400/20',
    dot: 'bg-violet-500',
  },
  neutral: {
    chip: 'bg-muted text-muted-foreground ring-border',
    dot: 'bg-muted-foreground/60',
  },
}

export function StatusBadge({
  label,
  tone,
}: {
  label: string
  tone: StatusTone
}) {
  const { chip, dot } = STATUS_TONES[tone]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap ring-1 ring-inset',
        chip,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}

/* -------------------------------------------------------------------------- */
/* People                                                                      */
/* -------------------------------------------------------------------------- */

const AVATAR_TONES = [
  'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
]

export function PersonAvatar({
  name,
  imageUrl,
  className,
}: {
  name: string
  /** A real photo (the candidate's own upload). Falls back to initials when
   * absent or when it fails to load — presigned URLs expire. */
  imageUrl?: string | null
  className?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  if (imageUrl && failedUrl !== imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        aria-hidden
        onError={() => setFailedUrl(imageUrl)}
        className={cn(
          'size-6 shrink-0 rounded-full bg-muted object-cover ring-2 ring-background',
          className,
        )}
      />
    )
  }

  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ring-2 ring-background',
        AVATAR_TONES[hashIndex(name, AVATAR_TONES.length)],
        className,
      )}
    >
      {initials}
    </span>
  )
}

export function PersonCell({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2">
      <PersonAvatar name={name} />
      <span className="truncate">{name}</span>
    </div>
  )
}

/** Overlapping avatars, e.g. the candidates sitting in a pipeline. */
export function AvatarStack({
  names,
  max = 3,
  total,
}: {
  names: string[]
  max?: number
  total?: number
}) {
  const shown = names.slice(0, max)
  const count = total ?? names.length
  const overflow = count - shown.length

  return (
    <div className="flex items-center">
      <div className="flex -space-x-1.5">
        {shown.map((name) => (
          <PersonAvatar key={name} name={name} className="size-5" />
        ))}
      </div>
      {overflow > 0 && (
        <span className="ml-2 text-[11px] font-medium text-muted-foreground">
          +{overflow}
        </span>
      )}
    </div>
  )
}
