import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { JobForm } from './components/job-form'
import { emptyJobFormInput } from './components/job-form-schema'
import { useCreateJob } from './api'

/**
 * Nine fields — the "new page, not a drawer" threshold from the request that
 * started this screen (M3g). Fields live in the shared `<JobForm>` now that
 * `EditJobPage` needs the identical set.
 */
export function NewJobPage() {
  const navigate = useNavigate()
  const createJob = useCreateJob()
  const [submitError, setSubmitError] = useState<string | null>(null)

  return (
    <>
      <PageHeader
        title="New job"
        description="Open a requisition and it appears in Job Management."
        actions={
          <Button variant="ghost" size="sm" className="text-[13px]" asChild>
            <Link to="/admin/jobs">
              <ArrowLeft />
              Cancel
            </Link>
          </Button>
        }
      />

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
              form="new-job-form"
              size="sm"
              className="text-[13px]"
              disabled={createJob.isPending}
            >
              Create job
            </Button>
          </>
        }
      >
        <JobForm
          formId="new-job-form"
          defaultValues={emptyJobFormInput}
          onSubmit={(input) => {
            setSubmitError(null)
            createJob.mutate(input, {
              onSuccess: () => navigate('/admin/jobs'),
              onError: (error) =>
                setSubmitError(
                  error instanceof ApiError ? error.message : 'Could not create the requisition. Try again.',
                ),
            })
          }}
        />
      </SectionCard>
    </>
  )
}
