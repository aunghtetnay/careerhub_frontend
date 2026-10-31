import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SectionField } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { useJobs } from '@/features/admin/jobs/api'
import { useTeamMembers } from '@/features/admin/settings/team-api'
import { SOURCES, useCreateCandidate } from '../api'

const newCandidateSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters'),
  email: z.email('Enter a valid email address'),
  jobId: z.string().trim().min(1, 'Select a role'),
  source: z.enum(SOURCES),
  owner: z.string().trim().min(1, 'Select an owner'),
})

type NewCandidateValues = z.infer<typeof newCandidateSchema>

const defaultValues: NewCandidateValues = {
  name: '',
  email: '',
  jobId: '',
  source: 'Careers page',
  owner: '',
}

type AddCandidateSheetProps = {
  open: boolean
  companyId: string
  onOpenChange: (open: boolean) => void
}

/**
 * Five fields, so a drawer rather than the dedicated page `/admin/jobs/new`
 * uses for its nine — see the note in the context doc on where that line sits.
 *
 * "Role" is a select over the **current company's** open requisitions, not
 * free text: an application only makes sense against a live req at the
 * company whose Candidate Pipeline this sheet was opened from, and picking
 * one supplies `department` too, so that field never has to be asked for
 * separately. `companyId` on the new application itself is derived from the
 * picked job, not passed straight through — same "never trust a separate
 * copy of the same fact" reasoning `role`/`department` already followed.
 */
export function AddCandidateSheet({
  open,
  companyId,
  onOpenChange,
}: AddCandidateSheetProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { data: companyJobs = [] } = useJobs(companyId)
  const openJobs = companyJobs.filter((job) => job.status === 'Open')
  const { data: companyTeamMembers = [] } = useTeamMembers(companyId)
  // Owner is a select over the roster, not free text — same reasoning as the
  // offer/interview/hire forms' Owner field: typing invites typos and
  // one-off values that fragment the Owner facet filter on the grid. Active
  // members, no role restriction — coordinating a candidate isn't limited to
  // a couple of roles, unlike Approvers on the offer form.
  const ownerNames = companyTeamMembers
    .filter((member) => member.status === 'Active')
    .map((member) => member.name)
    .sort()
  const createCandidate = useCreateCandidate()

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewCandidateValues>({
    resolver: zodResolver(newCandidateSchema),
    defaultValues,
  })

  function onSubmit(values: NewCandidateValues) {
    const job = openJobs.find((candidate) => candidate.id === values.jobId)
    if (!job) {
      setSubmitError('That role is no longer open. Pick another.')
      return
    }

    setSubmitError(null)
    createCandidate.mutate(
      {
        name: values.name,
        email: values.email,
        role: job.title,
        department: job.department,
        source: values.source,
        owner: values.owner,
      },
      {
        onSuccess: () => {
          reset(defaultValues)
          onOpenChange(false)
        },
        onError: (error) =>
          setSubmitError(
            error instanceof ApiError ? error.message : "Couldn't add this candidate. Try again.",
          ),
      },
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset(defaultValues)
          setSubmitError(null)
        }
        onOpenChange(next)
      }}
    >
      <SheetContent className="gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Add candidate</SheetTitle>
          <SheetDescription>
            Starts at Applied. Move it through the pipeline from the grid.
          </SheetDescription>
        </SheetHeader>

        <form
          id="add-candidate-form"
          noValidate
          className="flex flex-col gap-4 overflow-y-auto p-4"
          onSubmit={handleSubmit(onSubmit)}
        >
          <SectionField
            htmlFor="candidate-name"
            label="Full name"
            error={errors.name?.message}
          >
            <Input
              id="candidate-name"
              className="text-[13px]"
              aria-invalid={!!errors.name}
              {...register('name')}
            />
          </SectionField>

          <SectionField
            htmlFor="candidate-email"
            label="Email"
            error={errors.email?.message}
          >
            <Input
              id="candidate-email"
              type="email"
              className="text-[13px]"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </SectionField>

          <SectionField
            htmlFor="candidate-role"
            label="Role"
            hint={openJobs.length === 0 ? 'No open requisitions right now.' : undefined}
            error={errors.jobId?.message}
          >
            <Controller
              control={control}
              name="jobId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={openJobs.length === 0}
                >
                  <SelectTrigger
                    id="candidate-role"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.jobId}
                  >
                    <SelectValue placeholder="Select an open role" />
                  </SelectTrigger>
                  <SelectContent>
                    {openJobs.map((job) => (
                      <SelectItem key={job.id} value={job.id} className="text-[13px]">
                        {job.title} — {job.department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField htmlFor="candidate-source" label="Source">
            <Controller
              control={control}
              name="source"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="candidate-source" className="w-full text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((source) => (
                      <SelectItem key={source} value={source} className="text-[13px]">
                        {source}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="candidate-owner"
            label="Owner"
            hint={
              ownerNames.length === 0
                ? 'No active team members yet.'
                : 'The recruiter accountable for this application.'
            }
            error={errors.owner?.message}
          >
            <Controller
              control={control}
              name="owner"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={ownerNames.length === 0}
                >
                  <SelectTrigger
                    id="candidate-owner"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.owner}
                  >
                    <SelectValue placeholder="Select an owner" />
                  </SelectTrigger>
                  <SelectContent>
                    {ownerNames.map((name) => (
                      <SelectItem key={name} value={name} className="text-[13px]">
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>
        </form>

        <SheetFooter className="border-t">
          {submitError && (
            <p className="text-[11px] text-destructive">{submitError}</p>
          )}
          <Button
            type="submit"
            form="add-candidate-form"
            size="sm"
            className="text-[13px]"
            disabled={createCandidate.isPending}
          >
            <Plus />
            Add candidate
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
