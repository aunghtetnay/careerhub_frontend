import { useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'

import { Input } from '@/components/ui/input'

/** Mirrors `MAX.tag` on the API, and `@ArrayMaxSize(30)` beside it. */
const SKILL_MAX = 40
const SKILLS_MAX = 30

/**
 * Skills as chips rather than a comma-separated string in a text box.
 *
 * The field used to be plain text: you typed "React, SQL" and it stayed
 * looking like a sentence, so there was no signal that the comma meant
 * anything or that the value had been understood. Here a comma — or Enter,
 * or leaving the field — commits what you typed as a chip, and Backspace on
 * an empty box takes the last one back.
 */
export function SkillsInput({
  value,
  onChange,
  id,
}: {
  value: string[]
  onChange: (next: string[]) => void
  id?: string
}) {
  const [draft, setDraft] = useState('')

  function commit(raw: string) {
    const skill = raw.trim().replace(/,+$/, '').trim()
    setDraft('')
    if (skill === '' || skill.length > SKILL_MAX) return
    // Case-insensitive de-dupe: "react" and "React" are one skill.
    if (value.some((existing) => existing.toLowerCase() === skill.toLowerCase())) return
    if (value.length >= SKILLS_MAX) return
    onChange([...value, skill])
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === ',' || event.key === 'Enter') {
      event.preventDefault()
      commit(draft)
      return
    }
    if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  const tooLong = draft.trim().length > SKILL_MAX
  const full = value.length >= SKILLS_MAX

  return (
    <div className="flex flex-col gap-1.5">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((skill) => (
            <li
              key={skill}
              className="flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[12px] font-medium"
            >
              <span className="truncate">{skill}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((s) => s !== skill))}
                aria-label={`Remove ${skill}`}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Input
        id={id}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        // Leaving the field commits too: typing a skill and tabbing away
        // should not silently discard it.
        onBlur={() => commit(draft)}
        placeholder={full ? `Up to ${SKILLS_MAX} skills` : 'Type a skill and press comma or Enter'}
        disabled={full}
        className="text-[13px]"
        aria-label="Add a skill"
      />

      {tooLong ? (
        <p className="text-[11px] text-destructive">
          Keep each skill under {SKILL_MAX} characters.
        </p>
      ) : null}
    </div>
  )
}
