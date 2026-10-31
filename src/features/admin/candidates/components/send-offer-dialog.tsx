import { useState } from 'react'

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
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useJobs } from '@/features/admin/jobs/api'
import { useSendQuickOffer } from '@/features/admin/offers/api'
import type { Candidate } from '../api'

/** Far enough out for a notice period, near enough to be a real date. */
function defaultStartDate(): string {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

type SendOfferDialogProps = {
  candidate: Candidate | null
  onOpenChange: (open: boolean) => void
}

/**
 * Sends the offer, rather than pointing at the form that sends it.
 *
 * Moving someone to the Offer stage took one click; writing the offer took
 * a separate page asking for equity, approvers and an owner. So candidates
 * sat looking at "Current stage: Offer" with nothing to accept, because
 * the stage was easy to reach and the offer was not.
 *
 * Two fields, both prefilled — the salary from the job's own range, the
 * start date thirty days out. The full form is still there for a team that
 * routes approvals or grants equity; this is for the common case, which is
 * neither.
 */
export function SendOfferDialog({ candidate, onOpenChange }: SendOfferDialogProps) {
  const { companyId } = useCurrentCompany()
  const { data: jobs = [] } = useJobs(companyId)
  const sendOffer = useSendQuickOffer()

  const job = candidate?.jobId ? jobs.find((row) => row.id === candidate.jobId) : undefined
  // The top of the advertised range: the offer a team actually makes is
  // rarely the bottom of what they advertised, and a wrong default that is
  // visibly wrong gets corrected, where a zero gets sent.
  const suggested = job?.salaryMax ?? job?.salaryMin ?? 0
  // The offer inherits the job's currency server-side. Naming it here means
  // the person typing the number knows which one they are typing.
  const currency = job?.salaryCurrency ?? 'MMK'

  const [salary, setSalary] = useState(String(suggested || ''))
  const [startDate, setStartDate] = useState(defaultStartDate)

  // Reset per candidate during render, so the dialog never carries the
  // previous person's numbers.
  const [shownFor, setShownFor] = useState(candidate?.id ?? null)
  if ((candidate?.id ?? null) !== shownFor) {
    setShownFor(candidate?.id ?? null)
    setSalary(String(suggested || ''))
    setStartDate(defaultStartDate())
  }

  const amount = Number(salary)
  const valid = Number.isFinite(amount) && amount > 0 && startDate !== ''

  function send() {
    if (!candidate || !valid) return
    sendOffer.mutate(
      {
        candidateId: candidate.id,
        candidateName: candidate.name,
        role: candidate.role,
        department: candidate.department,
        owner: candidate.owner,
        baseSalary: Math.round(amount),
        startDate: new Date(`${startDate}T00:00:00`).toISOString(),
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  return (
    <Dialog open={candidate !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {candidate && (
          <>
            <DialogHeader>
              <DialogTitle>Send an offer to {candidate.name}</DialogTitle>
              <DialogDescription>
                {candidate.role} · {candidate.department}
                <span className="block pt-2">
                  They get it by email straight away and can accept or decline from their
                  portal. They have 7 days to respond.
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="offer-salary" className="text-[13px]">
                  Base salary ({currency})
                </Label>
                <Input
                  id="offer-salary"
                  type="number"
                  min={1}
                  className="text-[13px]"
                  value={salary}
                  onChange={(event) => setSalary(event.target.value)}
                />
                {job && suggested > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    From the range advertised on {job.title}.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="offer-start" className="text-[13px]">
                  Start date
                </Label>
                <Input
                  id="offer-start"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  className="text-[13px]"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </div>

              <p className="text-[11px] text-muted-foreground">
                Equity and approvers can be added afterwards on the offer itself.
              </p>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                className="text-[13px]"
                onClick={() => onOpenChange(false)}
              >
                Not now
              </Button>
              <Button
                size="sm"
                className="text-[13px]"
                disabled={!valid || sendOffer.isPending}
                onClick={send}
              >
                {sendOffer.isPending ? 'Sending…' : 'Send offer'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
