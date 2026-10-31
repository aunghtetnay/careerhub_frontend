import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatePicker } from '@/components/date-picker'
import { PageHeader } from '@/components/page-header'
import { PeoplePicker } from '@/components/people-picker'
import { SectionCard, SectionField } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { ApiError } from '@/lib/api-client'
import { useCandidates } from '@/features/admin/candidates/api'
import { useTeamMembers } from '@/features/admin/settings/team-api'
import { useCreateOffer } from './api'

const newOfferSchema = z.object({
  candidateId: z.string().trim().min(1, 'Select a candidate'),
  baseSalary: z.coerce.number().int().min(1, 'Enter a base salary'),
  equity: z.string().trim(),
  startDate: z.string().trim().min(1, 'Pick a start date'),
  approvers: z.array(z.string()).min(1, 'Select at least one approver'),
  owner: z.string().trim().min(1, 'Select an owner'),
})

// `baseSalary` is coerced from a string input to a number — same reason
// `openings` and `durationMins` needed the third `useForm` generic elsewhere.
type NewOfferFormInput = z.input<typeof newOfferSchema>
type NewOfferValues = z.output<typeof newOfferSchema>

/**
 * Six fields, one a multi-select — the same shape call as the schedule-
 * interview page, so this is a page too, not a drawer. `/admin/offers` →
 * Create offer routes here rather than opening on top of the grid.
 *
 * "Candidate" is a select over applications **at the Offer stage**, not every
 * active application — picking one supplies `role` and `department`, the same
 * tie-in pattern `AddCandidateSheet` and the schedule-interview page use.
 */
export function NewOfferPage() {
  const location = useLocation()
  const prefilledCandidateId =
    (location.state as { candidateId?: string } | null)?.candidateId ?? ''

  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { companyId } = useCurrentCompany()
  const { data: companyCandidates = [] } = useCandidates(companyId)
  // An offer only makes sense once a candidate has actually reached the
  // Offer stage of their pipeline — earlier stages haven't been decided on
  // yet, and Hired/Rejected are already past this step.
  const eligibleCandidates = companyCandidates.filter(
    (candidate) => candidate.stage === 'Offer',
  )

  const { data: companyTeamMembers = [] } = useTeamMembers(companyId)
  // Per the role permissions on the Settings → Team screen, Admins and
  // Hiring managers are the roles that actually approve an offer.
  const approverNames = companyTeamMembers
    .filter(
      (member) =>
        member.status === 'Active' &&
        (member.staffRole === 'Admin' || member.staffRole === 'Hiring manager'),
    )
    .map((member) => member.name)
    .sort()

  // Owner is a select over the roster, not free text — same reasoning as the
  // Add hire drawer's Owner field: typing invites typos that fragment the
  // Owner facet filter on the grid. No role restriction; any active member
  // can own an offer the way `offerOwners` in the old mock data showed.
  const ownerNames = companyTeamMembers
    .filter((member) => member.status === 'Active')
    .map((member) => member.name)
    .sort()

  const createOffer = useCreateOffer()

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<NewOfferFormInput, unknown, NewOfferValues>({
    resolver: zodResolver(newOfferSchema),
    defaultValues: {
      // Prefilled when the pipeline sent them here — the same
      // `state: { candidateId }` handoff "Schedule interview" already
      // uses, so moving someone to the Offer stage can lead straight into
      // writing one instead of to an empty picker.
      candidateId: prefilledCandidateId,
      baseSalary: 0,
      equity: '—',
      startDate: '',
      approvers: [],
      owner: '',
    },
  })

  function onSubmit(values: NewOfferValues) {
    const candidate = eligibleCandidates.find(
      (candidate) => candidate.id === values.candidateId,
    )
    if (!candidate) {
      setSubmitError('That candidate is no longer at the Offer stage.')
      return
    }

    setSubmitError(null)
    createOffer.mutate(
      {
        candidateName: candidate.name,
        role: candidate.role,
        department: candidate.department,
        baseSalary: values.baseSalary,
        equity: values.equity || '—',
        startDate: values.startDate,
        approvers: values.approvers,
        owner: values.owner,
        candidateId: values.candidateId,
      },
      {
        onSuccess: () => navigate('/admin/offers'),
        onError: (error) =>
          setSubmitError(
            error instanceof ApiError ? error.message : "Couldn't create this offer. Try again.",
          ),
      },
    )
  }

  return (
    <>
      <PageHeader
        title="Create offer"
        description="Starts as a draft — send it for approval from the grid."
        actions={
          <Button variant="ghost" size="sm" className="text-[13px]" asChild>
            <Link to="/admin/offers">
              <ArrowLeft />
              Cancel
            </Link>
          </Button>
        }
      />

      <SectionCard
        title="Offer details"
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
              form="new-offer-form"
              size="sm"
              className="text-[13px]"
              disabled={createOffer.isPending}
            >
              Create offer
            </Button>
          </>
        }
      >
        <form
          id="new-offer-form"
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={handleSubmit(onSubmit)}
        >
          <SectionField
            htmlFor="candidateId"
            label="Candidate"
            className="sm:col-span-2"
            hint={
              eligibleCandidates.length === 0
                ? 'No candidates are at the Offer stage right now.'
                : undefined
            }
            error={errors.candidateId?.message}
          >
            <Controller
              control={control}
              name="candidateId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={eligibleCandidates.length === 0}
                >
                  <SelectTrigger
                    id="candidateId"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.candidateId}
                  >
                    <SelectValue placeholder="Select a candidate" />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleCandidates.map((candidate) => (
                      <SelectItem
                        key={candidate.id}
                        value={candidate.id}
                        className="text-[13px]"
                      >
                        {candidate.name} — {candidate.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="baseSalary"
            label="Base salary (USD)"
            error={errors.baseSalary?.message}
          >
            <Input
              id="baseSalary"
              type="number"
              min={1}
              step={1000}
              className="text-[13px]"
              aria-invalid={!!errors.baseSalary}
              {...register('baseSalary')}
            />
          </SectionField>

          <SectionField
            htmlFor="equity"
            label="Equity"
            hint="As written on the letter. Leave blank if none."
          >
            <Input
              id="equity"
              placeholder="—"
              className="text-[13px]"
              {...register('equity')}
            />
          </SectionField>

          <SectionField
            htmlFor="startDate"
            label="Start date"
            className="sm:col-span-2"
            error={errors.startDate?.message}
          >
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <DatePicker
                  id="startDate"
                  value={field.value}
                  onChange={field.onChange}
                  aria-invalid={!!errors.startDate}
                />
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="approvers"
            label="Approvers"
            className="sm:col-span-2"
            hint="Admins and hiring managers can approve offers."
            error={errors.approvers?.message}
          >
            <Controller
              control={control}
              name="approvers"
              render={({ field }) => (
                <PeoplePicker
                  names={approverNames}
                  selected={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="owner"
            label="Owner"
            className="sm:col-span-2"
            hint="The recruiter accountable for this offer."
            error={errors.owner?.message}
          >
            <Controller
              control={control}
              name="owner"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="owner"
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
      </SectionCard>
    </>
  )
}
