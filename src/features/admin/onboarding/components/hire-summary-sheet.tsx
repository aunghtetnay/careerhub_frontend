import { PersonAvatar, StatusBadge } from '@/components/data-table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { Hire } from '../api'
import { HRIS_TONE } from './hris-tone'
import { STATUS_TONE } from './onboarding-status-tone'
import { Progress } from './progress-cell'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

type HireSummarySheetProps = {
  hire: Hire | null
  onOpenChange: (open: boolean) => void
}

/**
 * Read-only, same shape as `CandidateProfileSheet`. Named "summary" rather
 * than an itemized checklist — `Hire` only tracks task/document *totals*, not
 * a per-task list, so this can't show anything more granular than progress.
 */
export function HireSummarySheet({ hire, onOpenChange }: HireSummarySheetProps) {
  return (
    <Sheet open={hire !== null} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-md">
        {hire && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3">
                <PersonAvatar name={hire.name} className="size-9 text-[13px]" />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{hire.name}</SheetTitle>
                  <SheetDescription className="truncate">{hire.role}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <dl className="flex flex-col gap-4 overflow-y-auto p-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge label={hire.status} tone={STATUS_TONE[hire.status]} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Department</dt>
                <dd className="text-right font-medium">{hire.department}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Start date</dt>
                <dd className="text-right font-medium">
                  {dateFormatter.format(new Date(hire.startDate))}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tasks</dt>
                <dd className="text-right font-medium">
                  <Progress done={hire.tasksCompleted} total={hire.tasksTotal} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Documents</dt>
                <dd className="text-right font-medium">
                  <Progress
                    done={hire.documentsReceived}
                    total={hire.documentsRequired}
                  />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Owner</dt>
                <dd className="text-right font-medium">{hire.owner}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">HRIS sync</dt>
                <dd>
                  <StatusBadge label={hire.hrisSync} tone={HRIS_TONE[hire.hrisSync]} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Hire id</dt>
                <dd className="text-right font-medium text-muted-foreground">{hire.id}</dd>
              </div>
            </dl>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
