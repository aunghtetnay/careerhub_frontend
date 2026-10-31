import { useState } from 'react'
import { Plus, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type RequirementListInputProps = {
  id?: string
  value: string[]
  onChange: (next: string[]) => void
}

/**
 * Add-one-at-a-time list builder for `Job.requirements` — unlike `tags`
 * (a short comma-separated line of keywords), each requirement is a full
 * sentence, so it gets its own row rather than being crammed into one
 * `Input`. Scoped to `jobs/` for now rather than promoted to `components/`
 * — no second consumer exists yet, same discipline `PeoplePicker`/
 * `SectionCard` followed before their own promotions.
 */
export function RequirementListInput({ id, value, onChange }: RequirementListInputProps) {
  const [draft, setDraft] = useState('')

  function addRequirement() {
    const trimmed = draft.trim()
    if (!trimmed) return
    onChange([...value, trimmed])
    setDraft('')
  }

  function removeRequirement(index: number) {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          id={id}
          className="text-[13px]"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              addRequirement()
            }
          }}
          placeholder="e.g. 5+ years of experience"
        />
        <Button type="button" variant="outline" size="icon" onClick={addRequirement}>
          <Plus className="size-4" />
          <span className="sr-only">Add requirement</span>
        </Button>
      </div>

      {value.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {value.map((requirement, index) => (
            <li
              key={index}
              className="flex items-start justify-between gap-2 rounded-md border bg-muted/40 px-3 py-1.5 text-[13px]"
            >
              <span className="min-w-0 flex-1">{requirement}</span>
              <button
                type="button"
                onClick={() => removeRequirement(index)}
                className="text-muted-foreground hover:text-foreground shrink-0"
              >
                <X className="size-3.5" />
                <span className="sr-only">Remove requirement: {requirement}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
