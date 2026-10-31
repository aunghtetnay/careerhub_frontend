import { EntityLogo, StatusBadge, TagPillGroup } from '@/components/data-table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { Job } from '../api'
import { STATUS_TONE } from './job-status-tone'
import { Link } from 'react-router-dom'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

type JobSummarySheetProps = {
  job: Job | null
  onOpenChange: (open: boolean) => void
}

/**
 * Read-only, same shape as `CandidateProfileSheet` — every field it shows
 * already exists on `Job`, nothing invented. There's no job-detail route to
 * link out to yet, so this is "View job" in full for now.
 */
export function JobSummarySheet({ job, onOpenChange }: JobSummarySheetProps) {
  return (
    <Sheet open={job !== null} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-md">
        {job && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3">
                <EntityLogo name={job.title} className="size-9 text-[13px]" />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{job.title}</SheetTitle>
                  <SheetDescription className="truncate">{job.id}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <dl className="flex flex-col gap-4 overflow-y-auto p-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge label={job.status} tone={STATUS_TONE[job.status]} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Department</dt>
                <dd className="text-right font-medium">{job.department}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Location</dt>
                <dd className="text-right font-medium">
                  {job.location} · {job.workMode}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Employment type</dt>
                <dd className="text-right font-medium">{job.employmentType}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Openings</dt>
                <dd className="text-right font-medium">{job.openings}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Candidates in pipeline</dt>
                <dd className="text-right font-medium">
                  {job.candidates === 0 ? (
                    job.candidates
                  ) : (
                    <Link
                      to={`/admin/jobs/${job.id}/pipeline`}
                      className="underline underline-offset-4"
                    >
                      {job.candidates}
                    </Link>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Posted</dt>
                <dd className="text-right font-medium">
                  {dateFormatter.format(new Date(job.postedAt))}
                </dd>
              </div>

              {job.tags.length > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Tags</dt>
                  <dd>
                    <TagPillGroup labels={job.tags} />
                  </dd>
                </div>
              )}

              {job.requirements.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <dt className="text-muted-foreground">Requirements</dt>
                  <dd>
                    <ul className="list-disc space-y-1 pl-4">
                      {job.requirements.map((requirement) => (
                        <li key={requirement}>{requirement}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
