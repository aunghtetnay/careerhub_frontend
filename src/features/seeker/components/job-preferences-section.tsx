import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Plus, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { LocationCombobox } from '@/components/location-combobox'
import { SectionCard } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import {
  EMPLOYMENT_TYPES,
  WORK_MODES,
  type EmploymentType,
  type WorkMode,
} from '@/features/admin/jobs/api'
import { usePublicJobFacets } from '@/features/marketing/data/jobs'
import {
  EMPTY_PREFERENCES,
  useMyPreferences,
  useUpdatePreferences,
  type JobPreferences,
} from '../data/preferences'

const MAX_ROLES = 10
const MAX_LOCATIONS = 10

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pr-1 pl-2.5 text-[12.5px]">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <X className="size-3" />
      </button>
    </span>
  )
}

/** A pill that toggles on/off — for short, fixed option sets where a
 * checkbox list would be heavier than the choice deserves. */
function TogglePill({
  label,
  selected,
  onToggle,
}: {
  label: string
  selected: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'bg-background hover:bg-accent',
      )}
    >
      {selected && <Check className="size-3.5" />}
      {label}
    </button>
  )
}

function toggleIn<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value))

function samePrefs(a: JobPreferences, b: JobPreferences): boolean {
  return (Object.keys(a) as (keyof JobPreferences)[]).every((key) => sameList(a[key], b[key]))
}

/**
 * Job preferences — what the candidate is looking for. Drives "Recommended
 * for you" on `/jobs` and `/portal/jobs` (`GET /portal/jobs/recommended`).
 * Every section is optional; an empty one means "no preference", not
 * "nothing". Roles and locations are free text, so a job the lists below
 * have never heard of can still match.
 *
 * Was its own page (`/portal/preferences`, now a redirect); it lives at the
 * bottom of `/portal/profile` so everything about the candidate is edited
 * in one place. Saved separately from "About you" — a different endpoint
 * (`PATCH /portal/preferences`), with its own sticky save bar.
 */
export function JobPreferencesSection() {
  const { data, isLoading, isError } = useMyPreferences()

  return (
    <section id="preferences" className="flex scroll-mt-20 flex-col gap-4">
      <div className="pt-4">
        <h2 className="text-base font-semibold tracking-tight">Job preferences</h2>
        <p className="text-[13px] text-muted-foreground">
          Tell us what you're looking for — we rank open roles against it and show you the best
          matches first.
        </p>
      </div>
      {isLoading ? (
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : isError || !data ? (
        <p className="text-[13px] text-destructive">
          Couldn't load your preferences. Try reloading the page.
        </p>
      ) : (
        <PreferencesForm initial={data} />
      )}
    </section>
  )
}

function PreferencesForm({ initial }: { initial: JobPreferences }) {
  const [saved, setSaved] = useState<JobPreferences>(initial)
  const [prefs, setPrefs] = useState<JobPreferences>(initial)
  const [roleText, setRoleText] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const updatePreferences = useUpdatePreferences()
  const { data: facets } = usePublicJobFacets()

  const dirty = !samePrefs(prefs, saved)

  function change(next: JobPreferences) {
    setPrefs(next)
    setJustSaved(false)
  }

  function addRole() {
    const role = roleText.trim()
    if (!role) return
    if (!prefs.preferredRoles.some((existing) => existing.toLowerCase() === role.toLowerCase())) {
      change({ ...prefs, preferredRoles: [...prefs.preferredRoles, role].slice(0, MAX_ROLES) })
    }
    setRoleText('')
  }

  function onRoleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      addRole()
    }
  }

  async function save() {
    setError(null)
    try {
      const result = await updatePreferences.mutateAsync(prefs)
      setSaved(result)
      setPrefs(result)
      setJustSaved(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save your preferences. Try again.")
    }
  }

  // Categories come from what's actually posted, plus anything already
  // chosen that isn't posted right now (so it can still be removed).
  const categoryOptions = Array.from(
    new Set([...(facets?.categories ?? []).map((facet) => facet.value), ...prefs.preferredCategories]),
  ).sort()

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Roles you want"
        description="Job titles or keywords, e.g. “Frontend Developer” or “Designer”. A job matches if its title contains one."
      >
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Input
              value={roleText}
              onChange={(event) => setRoleText(event.target.value)}
              onKeyDown={onRoleKeyDown}
              placeholder="Add a role and press Enter"
              aria-label="Add a role"
              maxLength={80}
              disabled={prefs.preferredRoles.length >= MAX_ROLES}
              className="text-[13px]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1 text-[13px]"
              onClick={addRole}
              disabled={!roleText.trim() || prefs.preferredRoles.length >= MAX_ROLES}
            >
              <Plus />
              Add
            </Button>
          </div>
          {prefs.preferredRoles.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {prefs.preferredRoles.map((role) => (
                <Chip
                  key={role}
                  label={role}
                  onRemove={() =>
                    change({ ...prefs, preferredRoles: prefs.preferredRoles.filter((r) => r !== role) })
                  }
                />
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-muted-foreground">
              No roles yet — we'll fall back to your profile headline.
            </p>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Categories" description="Teams or fields you want to work in.">
        {categoryOptions.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">No categories are posted right now.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((category) => (
              <TogglePill
                key={category}
                label={category}
                selected={prefs.preferredCategories.includes(category)}
                onToggle={() =>
                  change({ ...prefs, preferredCategories: toggleIn(prefs.preferredCategories, category) })
                }
              />
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Where"
        description="Cities you'd work in. Pick “Remote” to match remote roles anywhere."
      >
        <div className="flex flex-col gap-3">
          <div className="max-w-sm">
            <LocationCombobox
              value=""
              onChange={(location) => {
                if (!location || prefs.preferredLocations.includes(location)) return
                change({
                  ...prefs,
                  preferredLocations: [...prefs.preferredLocations, location].slice(0, MAX_LOCATIONS),
                })
              }}
            />
          </div>
          {prefs.preferredLocations.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {prefs.preferredLocations.map((location) => (
                <Chip
                  key={location}
                  label={location}
                  onRemove={() =>
                    change({
                      ...prefs,
                      preferredLocations: prefs.preferredLocations.filter((l) => l !== location),
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="How you want to work">
        <div className="flex flex-col gap-4">
          <div>
            <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Employment type
            </p>
            <div className="flex flex-wrap gap-2">
              {EMPLOYMENT_TYPES.map((type: EmploymentType) => (
                <TogglePill
                  key={type}
                  label={type}
                  selected={prefs.preferredEmploymentTypes.includes(type)}
                  onToggle={() =>
                    change({
                      ...prefs,
                      preferredEmploymentTypes: toggleIn(prefs.preferredEmploymentTypes, type),
                    })
                  }
                />
              ))}
            </div>
          </div>
          <div>
            <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Work mode
            </p>
            <div className="flex flex-wrap gap-2">
              {WORK_MODES.map((mode: WorkMode) => (
                <TogglePill
                  key={mode}
                  label={mode}
                  selected={prefs.preferredWorkModes.includes(mode)}
                  onToggle={() =>
                    change({ ...prefs, preferredWorkModes: toggleIn(prefs.preferredWorkModes, mode) })
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Sticky save bar — the form is long enough that a footer on the last
          card would be off-screen while editing the first. */}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur">
        {error ? (
          <span className="mr-auto text-[13px] text-destructive">{error}</span>
        ) : justSaved && !dirty ? (
          <span className="mr-auto flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <Check aria-hidden className="size-4 text-emerald-600" />
            Saved.
            <Link
              to="/portal/jobs"
              className="flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
            >
              See your matches <ArrowRight className="size-3.5" />
            </Link>
          </span>
        ) : (
          <span className="mr-auto text-[12px] text-muted-foreground">
            {dirty ? 'You have unsaved changes.' : 'All changes saved.'}
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-[13px]"
          disabled={!dirty}
          onClick={() => {
            setPrefs(saved)
            setError(null)
          }}
        >
          Reset
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-[13px]"
          disabled={samePrefs(prefs, EMPTY_PREFERENCES)}
          onClick={() => change(EMPTY_PREFERENCES)}
        >
          Clear all
        </Button>
        <Button
          type="button"
          size="sm"
          className="text-[13px]"
          disabled={!dirty || updatePreferences.isPending}
          onClick={save}
        >
          {updatePreferences.isPending ? 'Saving…' : 'Save preferences'}
        </Button>
      </div>
    </div>
  )
}
