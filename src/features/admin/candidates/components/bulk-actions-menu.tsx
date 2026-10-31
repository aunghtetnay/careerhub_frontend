import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  PIPELINE_STAGES,
  REJECTION_REASONS,
  REJECTION_REASON_LABEL,
  type BulkPatch,
  type PipelineStage,
  type RejectionReason,
} from '../api'

type BulkActionsMenuProps = {
  count: number
  pending: boolean
  onApply: (patch: BulkPatch) => void
}

/**
 * Screening is done fifty applicants at a time. This is the difference
 * between that being one action and being fifty.
 *
 * Two layers on purpose: a move to an ordinary stage is one click, because
 * it is reversible and done constantly. Rejecting a batch opens a dialog
 * that names the number and demands a reason — it is terminal, it is the
 * one action here that reaches candidates by email, and doing it to forty
 * people by accident is not a mistake anyone should be one click away from.
 */
export function BulkActionsMenu({ count, pending, onApply }: BulkActionsMenuProps) {
  const [confirmingReject, setConfirmingReject] = useState(false)
  const [reason, setReason] = useState<RejectionReason | ''>('')
  const [note, setNote] = useState('')

  function openReject() {
    setReason('')
    setNote('')
    setConfirmingReject(true)
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="text-[13px]" disabled={pending}>
            {pending ? 'Updating…' : `Bulk actions (${count})`}
            <ChevronDown className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">
            Move {count} {count === 1 ? 'candidate' : 'candidates'} to
          </DropdownMenuLabel>
          {PIPELINE_STAGES.filter((stage) => stage !== 'Rejected').map((stage) => (
            <DropdownMenuItem
              key={stage}
              className="text-[13px]"
              onSelect={() => onApply({ stage })}
            >
              {stage}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" className="text-[13px]" onSelect={openReject}>
            Reject…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmingReject} onOpenChange={setConfirmingReject}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Reject {count} {count === 1 ? 'candidate' : 'candidates'}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Each one is moved to Rejected and notified by email. The reason is recorded
              against every move and stays internal — candidates are not told why.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bulk-reject-reason" className="text-[13px]">
                Reason
              </Label>
              <select
                id="bulk-reject-reason"
                className="h-9 rounded-md border bg-transparent px-3 text-[13px] shadow-xs"
                value={reason}
                onChange={(event) => setReason(event.target.value as RejectionReason)}
              >
                <option value="">Choose a reason…</option>
                {REJECTION_REASONS.map((value) => (
                  <option key={value} value={value}>
                    {REJECTION_REASON_LABEL[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bulk-reject-note" className="text-[13px]">
                Note <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="bulk-reject-note"
                rows={2}
                className="text-[13px]"
                placeholder="Applies to all of them."
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={reason === ''}
              onClick={() => {
                if (reason === '') return
                onApply({
                  stage: 'Rejected' satisfies PipelineStage,
                  reason,
                  reasonNote: note.trim() || undefined,
                })
                setConfirmingReject(false)
              }}
            >
              Reject {count}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
