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
import { DatePicker } from '@/components/date-picker'
import { SectionField } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { ApiError } from '@/lib/api-client'
import { useOffers } from '@/features/admin/offers/api'
import { useTeamMembers } from '@/features/admin/settings/team-api'
import { useCreateHire, useHires } from '../api'

const newHireSchema = z.object({
  offerId: z.string().trim().min(1, 'Select an accepted offer'),
  startDate: z.string().trim().min(1, 'Pick a start date'),
  owner: z.string().trim().min(1, 'Select a coordinator'),
  tasksTotal: z.coerce.number().int().min(1, 'At least 1 task'),
  documentsRequired: z.coerce.number().int().min(1, 'At least 1 document'),
})

// `tasksTotal`/`documentsRequired` are coerced from string inputs to numbers —
// same reason other forms in this app needed the third `useForm` generic.
type NewHireFormInput = z.input<typeof newHireSchema>
type NewHireValues = z.output<typeof newHireSchema>

const defaultValues: NewHireFormInput = {
  offerId: '',
  startDate: '',
  owner: '',
  tasksTotal: 12,
  documentsRequired: 4,
}

type AddHireSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Five fields, so a drawer — same weight class as `AddCandidateSheet`, not
 * the dedicated-page treatment the multi-select forms (interviews, offers)
 * got. "Accepted offer" supplies name, role, and department; picking one also
 * suggests a start date (the offer's own), editable afterward.
 */
export function AddHireSheet({ open, onOpenChange }: AddHireSheetProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { companyId } = useCurrentCompany()
  const { data: companyOffers = [] } = useOffers(companyId)
  const { data: companyHires = [] } = useHires(companyId)
  // Onboarding is created when an offer is accepted, so the picker only
  // offers **accepted offers that don't already have an onboarding record**,
  // checked via the real `offerId` link (`Hire.offerId`), not a name match.
  const eligibleOffers = companyOffers.filter(
    (offer) =>
      offer.status === 'Accepted' &&
      !companyHires.some((hire) => hire.offerId === offer.id),
  )

  const { data: companyTeamMembers = [] } = useTeamMembers(companyId)
  // A select over the team roster, not free text: typing a name is how the
  // Owner facet filter on the grid ends up with typos and one-off values that
  // never match anything else. Any active team member can coordinate an
  // onboarding — there's no role restriction the way Approvers has one.
  const ownerNames = companyTeamMembers
    .filter((member) => member.status === 'Active')
    .map((member) => member.name)
    .sort()

  const createHire = useCreateHire()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<NewHireFormInput, unknown, NewHireValues>({
    resolver: zodResolver(newHireSchema),
    defaultValues,
  })

  function onSubmit(values: NewHireValues) {
    const offer = eligibleOffers.find((offer) => offer.id === values.offerId)
    if (!offer) {
      setSubmitError('That offer is no longer available. Pick another.')
      return
    }

    setSubmitError(null)
    createHire.mutate(
      {
        name: offer.candidateName,
        role: offer.role,
        department: offer.department,
        startDate: values.startDate,
        owner: values.owner,
        tasksTotal: values.tasksTotal,
        documentsRequired: values.documentsRequired,
        offerId: offer.id,
      },
      {
        onSuccess: () => {
          reset(defaultValues)
          onOpenChange(false)
        },
        onError: (error) =>
          setSubmitError(
            error instanceof ApiError ? error.message : "Couldn't add this hire. Try again.",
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
          <SheetTitle>Add hire</SheetTitle>
          <SheetDescription>
            Starts at Pre-boarding. Move it through the checklist from the grid.
          </SheetDescription>
        </SheetHeader>

        <form
          id="add-hire-form"
          noValidate
          className="flex flex-col gap-4 overflow-y-auto p-4"
          onSubmit={handleSubmit(onSubmit)}
        >
          <SectionField
            htmlFor="hire-offer"
            label="Accepted offer"
            hint={
              eligibleOffers.length === 0
                ? 'No accepted offers are waiting to be onboarded.'
                : undefined
            }
            error={errors.offerId?.message}
          >
            <Controller
              control={control}
              name="offerId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value)
                    const offer = eligibleOffers.find((o) => o.id === value)
                    if (offer) setValue('startDate', offer.startDate)
                  }}
                  disabled={eligibleOffers.length === 0}
                >
                  <SelectTrigger
                    id="hire-offer"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.offerId}
                  >
                    <SelectValue placeholder="Select an accepted offer" />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleOffers.map((offer) => (
                      <SelectItem key={offer.id} value={offer.id} className="text-[13px]">
                        {offer.candidateName} — {offer.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="hire-start-date"
            label="Start date"
            hint="Suggested from the offer; adjust if it changed."
            error={errors.startDate?.message}
          >
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <DatePicker
                  id="hire-start-date"
                  value={field.value}
                  onChange={field.onChange}
                  aria-invalid={!!errors.startDate}
                />
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="hire-owner"
            label="Owner"
            hint="The coordinator accountable for reaching day one."
            error={errors.owner?.message}
          >
            <Controller
              control={control}
              name="owner"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="hire-owner"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.owner}
                  >
                    <SelectValue placeholder="Select a coordinator" />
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

          <div className="grid grid-cols-2 gap-4">
            <SectionField
              htmlFor="hire-tasks"
              label="Checklist tasks"
              error={errors.tasksTotal?.message}
            >
              <Input
                id="hire-tasks"
                type="number"
                min={1}
                className="text-[13px]"
                aria-invalid={!!errors.tasksTotal}
                {...register('tasksTotal')}
              />
            </SectionField>

            <SectionField
              htmlFor="hire-documents"
              label="Documents"
              error={errors.documentsRequired?.message}
            >
              <Input
                id="hire-documents"
                type="number"
                min={1}
                className="text-[13px]"
                aria-invalid={!!errors.documentsRequired}
                {...register('documentsRequired')}
              />
            </SectionField>
          </div>
        </form>

        <SheetFooter className="border-t">
          {submitError && (
            <p className="text-[11px] text-destructive">{submitError}</p>
          )}
          <Button
            type="submit"
            form="add-hire-form"
            size="sm"
            className="text-[13px]"
            disabled={createHire.isPending}
          >
            <Plus />
            Add hire
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
