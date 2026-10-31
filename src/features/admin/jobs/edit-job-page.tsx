import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { JobForm } from './components/job-form'
import { emptyJobFormInput, jobToFormInput } from './components/job-form-schema'
import { useJob, useUpdateJob } from './api'

/**
 * The edit form M8 flagged as not existing yet ("Edit" stayed `disabled` on
 * the row-actions menu, Duplicate the closest working substitute) — the same
 * `<JobForm>` `NewJobPage` uses, prefilled once `useJob(id)` resolves.
 */
export function EditJobPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const { data: job, isLoading, isError } = useJob(jobId)
  const updateJob = useUpdateJob()
  const [submitError, setSubmitError] = useState<string | null>(null)

  return (
    <>
      <PageHeader
        title="Edit job"
        description={job ? `Updating ${job.title}.` : 'Loading requisition…'}
        actions={
          <Button variant="ghost" size="sm" className="text-[13px]" asChild>
            <Link to="/admin/jobs">
              <ArrowLeft />
              Cancel
            </Link>
          </Button>
        }
      />

      {isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load this requisition. It may have been removed.
        </p>
      ) : (
        <SectionCard
          title="Requisition details"
          className="max-w-3xl"
          footer={
            <>
              {submitError && (
                <span className="mr-auto text-[11px] text-destructive">
                  {submitError}
                </span>
              )}
              <Button
                type="submit"
                form="edit-job-form"
                size="sm"
                className="text-[13px]"
                disabled={isLoading || updateJob.isPending}
              >
                Save changes
              </Button>
            </>
          }
        >
          <JobForm
            formId="edit-job-form"
            defaultValues={job ? jobToFormInput(job) : emptyJobFormInput}
            onSubmit={(input) => {
              if (!jobId) return
              setSubmitError(null)
              updateJob.mutate(
                { id: jobId, patch: input },
                {
                  onSuccess: () => navigate('/admin/jobs'),
                  onError: (error) =>
                    setSubmitError(
                      error instanceof ApiError ? error.message : 'Could not save changes. Try again.',
                    ),
                },
              )
            }}
          />
        </SectionCard>
      )}
    </>
  )
}
