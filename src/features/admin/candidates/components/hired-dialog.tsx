import { useState } from 'react'
import { PartyPopper } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api-client'
import { useCreateHire } from '@/features/admin/onboarding/api'
import type { Candidate } from '../api'

/** A sensible default start date: far enough out for a notice period,
 * close enough that nobody leaves it at a year away by accident. */
function defaultStartDate(): string {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

type HiredDialogProps = {
  candidate: Candidate | null
  onOpenChange: (open: boolean) => void
}

/**
 * The moment someone is hired.
 *
 * It used to be nothing — a stage changed and that was the end of it, which
 * is why the live data had candidates marked `Hired` and not one onboarding
 * record. Marking someone hired is the most consequential thing on this
 * screen and it was also the quietest.
 *
 * So this does two jobs at once: it marks the moment, and it offers the
 * only action that actually follows from it. "Not now" is a real option —
 * the hire is already recorded, and onboarding can be started later from
 * the Onboarding screen.
 */
export function HiredDialog({ candidate, onOpenChange }: HiredDialogProps) {
  const createHire = useCreateHire()
  const [startDate, setStartDate] = useState(defaultStartDate)
  const [error, setError] = useState<string | null>(null)

  // Reset per candidate, during render rather than in an effect, so the
  // dialog never shows the previous person's date.
  const [shownFor, setShownFor] = useState(candidate?.id ?? null)
  if ((candidate?.id ?? null) !== shownFor) {
    setShownFor(candidate?.id ?? null)
    setStartDate(defaultStartDate())
    setError(null)
  }

  function startOnboarding() {
    if (!candidate) return
    setError(null)
    createHire.mutate(
      {
        candidateId: candidate.id,
        name: candidate.name,
        role: candidate.role,
        department: candidate.department,
        startDate: new Date(`${startDate}T00:00:00`).toISOString(),
        owner: candidate.owner,
        // Defaults the coordinator adjusts on the Onboarding screen —
        // asking for a checklist length here would turn a moment of good
        // news into a form.
        tasksTotal: 5,
        documentsRequired: 3,
      },
      {
        onSuccess: () => onOpenChange(false),
        onError: (caught) =>
          setError(
            caught instanceof ApiError ? caught.message : "Couldn't start onboarding.",
          ),
      },
    )
  }

  return (
    <Dialog open={candidate !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {candidate && (
          <>
            <DialogHeader>
              <span className="flex size-10 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950">
                <PartyPopper aria-hidden className="size-5 text-emerald-700 dark:text-emerald-400" />
              </span>
              <DialogTitle className="pt-2">{candidate.name} is hired</DialogTitle>
              <DialogDescription>
                {candidate.role} · {candidate.department}
                <span className="block pt-2">
                  Start their onboarding now so nothing is dropped between here and their
                  first day.
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="hired-start-date" className="text-[13px]">
                Start date
              </Label>
              <Input
                id="hired-start-date"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                className="text-[13px]"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Tasks and documents are set up with defaults you can change on the Onboarding
                screen.
              </p>
            </div>

            {error && <p className="text-[13px] text-destructive">{error}</p>}

            <DialogFooter>
              {/* Not a cancel: the hire is already recorded either way, and
                  calling this "Cancel" would suggest it undoes that. */}
              <Button variant="outline" size="sm" className="text-[13px]" onClick={() => onOpenChange(false)}>
                Not now
              </Button>
              <Button
                size="sm"
                className="text-[13px]"
                disabled={!startDate || createHire.isPending}
                onClick={startOnboarding}
              >
                {createHire.isPending ? 'Starting…' : 'Start onboarding'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
