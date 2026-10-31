import { Link } from 'react-router-dom'
import { Bookmark, Building2, CalendarClock, Check, MapPin, Sparkles, Wallet } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Decoupled from any one feature's data type on purpose — shared by the
 * marketing site (`toJobCardData` in `features/marketing/data/jobs.ts`) and
 * the seeker portal (which reuses that same real `PublicJob`/`toJobCardData`
 * rather than having its own). Each caller maps its own job into this shape
 * rather than the card knowing about either one.
 */
export type JobCardData = {
  id: string
  companyName: string
  title: string
  tags: string[]
  /** Rendered only if non-empty. */
  requirements: string[]
  location: string
  /** Pre-formatted, e.g. "2 days ago". */
  postedLabel: string
  /** Pre-formatted by the caller's own `formatSalary`; null hides the line
   * entirely rather than printing "Salary not specified", which reads worse
   * than saying nothing. */
  salaryLabel?: string | null
  /** Pre-formatted, e.g. "Closes in 5 days"; null hides it. */
  closingLabel?: string | null
}

type JobCardProps = {
  job: JobCardData
  /** Kept for call-site compatibility; the card no longer cycles colours. */
  toneIndex?: number
  /** `row` (the job boards): a full-width listing with every requirement on
   * its own line. `card` (default): a compact tile for grids — the home
   * page's featured jobs and the portal overview. Same fields either way. */
  layout?: 'card' | 'row'
  /** Where "View details" navigates — always `/jobs/${job.id}`. */
  href: string
  /** Both omitted → the bookmark is present but inert (a visitor). A caller
   * with a real saved-jobs backend passes both to make it a toggle. */
  saved?: boolean
  onToggleSave?: () => void
  /** Set when this job is one of the signed-in candidate's recommendations —
   * a "92% match" badge and the reasons. Omitted for
   * visitors and non-matches, so the card is exactly as before. */
  match?: { percent: number; reasons: string[] }
}

/** Board rows show this many requirements before "+N more" — enough to judge
 * fit at a glance without one posting taking a whole screen. */
const ROW_REQUIREMENTS = 4

function CompanyMark({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-lg border bg-white font-semibold text-foreground dark:bg-muted',
        size === 'md' ? 'size-11 text-base' : 'size-9 text-sm',
      )}
    >
      {name[0]}
    </span>
  )
}

function MatchBadge({ percent }: { percent: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-300">
      <Sparkles aria-hidden className="size-3" />
      {percent}% match
    </span>
  )
}

function MatchReasons({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return null
  return (
    <ul aria-label="Why this matches you" className="flex flex-wrap gap-x-4 gap-y-1">
      {reasons.map((reason) => (
        <li
          key={reason}
          className="flex max-w-full items-center gap-1 text-[12px] text-violet-700 dark:text-violet-300"
        >
          <Check aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{reason}</span>
        </li>
      ))}
    </ul>
  )
}

function Tags({ tags }: { tags: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="max-w-full truncate rounded-md border bg-white px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:bg-muted/50"
        >
          {tag}
        </span>
      ))}
    </div>
  )
}

function SaveButton({
  job,
  saved,
  onToggleSave,
}: Pick<JobCardProps, 'job' | 'saved' | 'onToggleSave'>) {
  return (
    <button
      type="button"
      aria-label={`${saved ? 'Unsave' : 'Save'} ${job.title} at ${job.companyName}`}
      aria-pressed={onToggleSave ? saved ?? false : undefined}
      onClick={onToggleSave}
      disabled={!onToggleSave}
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-md border bg-white text-muted-foreground dark:bg-transparent',
        onToggleSave && 'hover:text-foreground',
        saved && 'text-foreground',
      )}
    >
      <Bookmark aria-hidden className="size-4" fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}

const DETAILS_LINK =
  'shrink-0 rounded-md bg-foreground px-3 py-1.5 text-[13px] font-medium text-background'

/**
 * The job listing card — shared by the home page, the public `/jobs` board,
 * and the seeker portal, so they can never visually drift apart.
 *
 * Deliberately plain: a card-coloured surface, a hairline border, a neutral
 * company mark, and colour only where it carries meaning — the violet of a
 * personal match. It used to be a pastel gradient cycled by list position,
 * which made neighbouring postings look categorised when they weren't.
 * Requirements are a real list, one per line: they are the part of a posting
 * a candidate actually screens themselves against.
 */
export function JobCard({ job, layout = 'card', href, saved, onToggleSave, match }: JobCardProps) {
  // Off-white rather than white: on a white page a white card only exists
  // through its border and shadow, which reads as a form field; a neutral-50
  // surface with a hairline border reads as a document. No hover state — a
  // list of listings that shifts under the pointer feels busy, and the title
  // and buttons are already the obvious click targets.
  // A match looks like every other card — the badge and the reasons line say
  // it. (A coloured edge was tried and read as decoration, not information.)
  const surface =
    'rounded-xl border border-neutral-200 bg-neutral-50 text-card-foreground dark:border-border dark:bg-card'

  if (layout === 'row') {
    const shown = job.requirements.slice(0, ROW_REQUIREMENTS)
    const hidden = job.requirements.length - shown.length

    return (
      <article className={cn(surface, 'flex flex-col gap-4 p-5 sm:p-6')}>
        <div className="flex items-start gap-4">
          <CompanyMark name={job.companyName} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="max-w-full min-w-0 text-[16px] leading-snug font-semibold break-words">
                <Link to={href}>
                  {job.title}
                </Link>
              </h3>
              {match && <MatchBadge percent={match.percent} />}
            </div>
            <p className="flex items-center gap-1.5 pt-0.5 text-[13px] text-muted-foreground">
              <Building2 aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">
                {job.companyName} · {job.postedLabel}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <SaveButton job={job} saved={saved} onToggleSave={onToggleSave} />
            <Link to={href} className={cn(DETAILS_LINK, 'hidden sm:inline-block')}>
              View details
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5 shrink-0" />
            {job.location}
          </span>
          {job.salaryLabel && (
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Wallet aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              {job.salaryLabel}
            </span>
          )}
          {job.closingLabel && (
            <span className="flex items-center gap-1.5">
              <CalendarClock aria-hidden className="size-3.5 shrink-0" />
              {job.closingLabel}
            </span>
          )}
        </div>

        <Tags tags={job.tags} />

        {shown.length > 0 && (
          <div className="border-t pt-4">
            <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Requirements
            </p>
            <ul className="flex flex-col gap-1.5">
              {shown.map((requirement) => (
                <li key={requirement} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
                  <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-foreground/50" />
                  <span className="min-w-0 break-words">{requirement}</span>
                </li>
              ))}
            </ul>
            {hidden > 0 && (
              <Link
                to={href}
                className="inline-block pt-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground hover:underline"
              >
                +{hidden} more
              </Link>
            )}
          </div>
        )}

        {match && match.reasons.length > 0 && (
          <div className="rounded-lg border border-violet-100 bg-white px-3 py-2 dark:border-violet-400/20 dark:bg-violet-500/10">
            <MatchReasons reasons={match.reasons} />
          </div>
        )}

        <Link to={href} className={cn(DETAILS_LINK, 'text-center sm:hidden')}>
          View details
        </Link>
      </article>
    )
  }

  return (
    <article className={cn(surface, 'flex flex-col p-5')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <CompanyMark name={job.companyName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{job.companyName}</p>
            <p className="text-[11px] text-muted-foreground">{job.postedLabel}</p>
          </div>
        </div>
        <SaveButton job={job} saved={saved} onToggleSave={onToggleSave} />
      </div>

      {match && (
        <div className="pt-3">
          <MatchBadge percent={match.percent} />
        </div>
      )}

      {/* `break-words` + a two-line clamp: a title is user input and can be one
          unbroken 500-character token, which otherwise runs straight out of
          the card and stretches the whole grid row. */}
      <h3 className="line-clamp-2 pt-3 text-base font-semibold break-words">{job.title}</h3>

      <div className="pt-3">
        <Tags tags={job.tags} />
      </div>

      {job.salaryLabel ? (
        <p className="pt-3 text-[13px] font-semibold">{job.salaryLabel}</p>
      ) : null}

      {job.requirements.length > 0 && (
        <ul className="flex flex-col gap-1 pt-3">
          {job.requirements.slice(0, 2).map((requirement) => (
            <li key={requirement} className="flex items-start gap-2 text-[12px] text-muted-foreground">
              <span aria-hidden className="mt-1.5 size-1 shrink-0 rounded-full bg-foreground/40" />
              <span className="line-clamp-1 break-all">{requirement}</span>
            </li>
          ))}
        </ul>
      )}

      {match && match.reasons.length > 0 && (
        <div className="pt-3">
          <MatchReasons reasons={match.reasons} />
        </div>
      )}

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
            <MapPin aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{job.location}</span>
          </p>
          {job.closingLabel ? (
            <p className="pt-0.5 text-[11px] text-muted-foreground">{job.closingLabel}</p>
          ) : null}
        </div>
        <Link to={href} className={DETAILS_LINK}>
          Details
        </Link>
      </div>
    </article>
  )
}
