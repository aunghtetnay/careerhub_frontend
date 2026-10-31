import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import {
  EMPLOYMENT_TYPES,
  EMPTY_JOB_FILTERS,
  POSTED_WITHIN_OPTIONS,
  WORK_MODES,
  activeFilterCount,
  type Facet,
  type JobFiltersState,
  type PostedWithin,
} from '../data/jobs'

type FilterGroupProps = {
  title: string
  options: readonly { value: string; count?: number }[]
  selected: string[]
  onToggle: (value: string) => void
}

function FilterGroup({ title, options, selected, onToggle }: FilterGroupProps) {
  return (
    <div>
      <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2.5 text-[13px]"
          >
            <Checkbox
              checked={selected.includes(option.value)}
              onCheckedChange={() => onToggle(option.value)}
            />
            <span className="min-w-0 flex-1 truncate">{option.value}</span>
            {option.count !== undefined && (
              <span className="text-[11px] text-muted-foreground tabular-nums">{option.count}</span>
            )}
          </label>
        ))}
      </div>
    </div>
  )
}

/** Single-select, unlike the checkbox groups — the windows nest (24 hours
 * is inside 7 days), so ticking two at once would never mean anything. */
function PostedWithinGroup({
  value,
  onChange,
}: {
  value: PostedWithin
  onChange: (value: PostedWithin) => void
}) {
  return (
    <div role="radiogroup" aria-label="Date posted">
      <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Date posted
      </p>
      <div className="flex flex-col gap-2">
        {POSTED_WITHIN_OPTIONS.map((option) => {
          const checked = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange(option.value)}
              className="flex items-center gap-2.5 text-left text-[13px] focus-visible:outline-none"
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-full border shadow-xs',
                  checked ? 'border-primary' : 'border-input',
                )}
              >
                {checked && <span className="size-2 rounded-full bg-primary" />}
              </span>
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type JobFiltersProps = {
  state: JobFiltersState
  onChange: (next: JobFiltersState) => void
  /** Real `department` values with their open-job counts — the "category"
   * concept has no fixed taxonomy on the backend, so the options come from
   * whatever's actually posted (`GET /public/jobs/facets`). */
  categoryOptions: Facet[]
}

const typeOptions = EMPLOYMENT_TYPES.map((value) => ({ value }))
const modeOptions = WORK_MODES.map((value) => ({ value }))

/**
 * Left-side advanced filter — plain and clean on purpose, no gradients or
 * colour here. The cards do the "colourful" work; a filter panel is a tool a
 * person scans quickly, the same reasoning that keeps the admin sidebar quiet
 * against its dense chrome.
 */
export function JobFilters({ state, onChange, categoryOptions }: JobFiltersProps) {
  const activeCount = activeFilterCount(state)

  function toggle<K extends 'categories' | 'types' | 'modes'>(key: K, value: string) {
    const current = state[key] as string[]
    onChange({
      ...state,
      [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    })
  }

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between pb-4">
        <h2 className="text-[13px] font-semibold">Filters</h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_JOB_FILTERS)}
            className="text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Clear ({activeCount})
          </button>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <PostedWithinGroup
          value={state.postedWithin}
          onChange={(postedWithin) => onChange({ ...state, postedWithin })}
        />
        <Separator />
        {categoryOptions.length > 0 && (
          <>
            <FilterGroup
              title="Category"
              options={categoryOptions}
              selected={state.categories}
              onToggle={(value) => toggle('categories', value)}
            />
            <Separator />
          </>
        )}
        <FilterGroup
          title="Employment type"
          options={typeOptions}
          selected={state.types}
          onToggle={(value) => toggle('types', value)}
        />
        <Separator />
        <FilterGroup
          title="Work mode"
          options={modeOptions}
          selected={state.modes}
          onToggle={(value) => toggle('modes', value)}
        />
      </div>
    </div>
  )
}
