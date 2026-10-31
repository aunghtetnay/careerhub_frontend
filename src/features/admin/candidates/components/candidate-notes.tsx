import { useState } from 'react'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { NOTE_MAX, useCandidateNotes, useCreateNote, useDeleteNote } from '../notes-api'

function when(iso: string): string {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleString()
}

/**
 * The running thread on a candidate. Notes are company-visible by design —
 * the point is that whoever opens this drawer next sees the context, rather
 * than it living in one recruiter's head between rounds. Only the author can
 * delete their own, which is what keeps the thread trustworthy as a record.
 */
export function CandidateNotes({ candidateId }: { candidateId: string }) {
  const { data: notes = [], isLoading } = useCandidateNotes(candidateId)
  const createNote = useCreateNote(candidateId)
  const deleteNote = useDeleteNote(candidateId)
  const [draft, setDraft] = useState('')

  const trimmed = draft.trim()
  const tooLong = trimmed.length > NOTE_MAX

  function submit() {
    if (trimmed === '' || tooLong) return
    createNote.mutate(trimmed, { onSuccess: () => setDraft('') })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Textarea
          id={`note-${candidateId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="What did you learn? Availability, salary expectations, how a call went…"
          rows={3}
          className="text-[13px]"
          aria-label="Add a note"
        />
        <div className="flex items-center justify-between gap-2">
          <span className={tooLong ? 'text-[11px] text-destructive' : 'text-[11px] text-muted-foreground'}>
            {tooLong ? `${trimmed.length} / ${NOTE_MAX} — too long` : `${trimmed.length} / ${NOTE_MAX}`}
          </span>
          <Button
            size="sm"
            className="text-[13px]"
            onClick={submit}
            disabled={trimmed === '' || tooLong || createNote.isPending}
          >
            {createNote.isPending ? 'Adding…' : 'Add note'}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : notes.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          No notes yet. The first one is usually the most useful.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note) => (
            <li key={note.id} className="rounded-lg border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium">{note.authorName}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {when(note.createdAt)}
                </span>
              </div>
              <p className="pt-1 text-[13px] whitespace-pre-wrap">{note.body}</p>
              {note.isMine ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-7 gap-1.5 px-2 text-[12px] text-muted-foreground"
                  onClick={() => deleteNote.mutate(note.id)}
                  disabled={deleteNote.isPending}
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
