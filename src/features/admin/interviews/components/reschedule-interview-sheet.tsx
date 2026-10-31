import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarClock } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { DatePicker } from '@/components/date-picker'
import { TimePicker } from '@/components/time-picker'
import { SectionField } from '@/components/section-card'
import type { Interview } from '../api'
import { splitInstant } from '@/lib/datetime'

const rescheduleSchema = z.object({
  date: z.string().trim().min(1, 'Pick a date'),
  time: z.string().trim().min(1, 'Pick a time'),
  durationMins: z.coerce.number().int().min(15, 'At least 15 minutes'),
  // Editable here because rescheduling is when a link usually changes —
  // and because this is the only edit surface an existing interview has,
  // so without it a round booked before the field existed could never be
  // given one.
  meetingLink: z.string().trim(),
  location: z.string().trim(),
})

// `durationMins` is coerced, so the input and output shapes differ — same
// reason `new-interview-page.tsx` needed the third `useForm` generic.
type RescheduleFormInput = z.input<typeof rescheduleSchema>
type RescheduleValues = z.output<typeof rescheduleSchema>

type RescheduleInterviewSheetProps = {
  interview: Interview | null
  onOpenChange: (open: boolean) => void
  onConfirm: (interview: Interview, values: RescheduleValues) => void
}

// Was `scheduledAt.split('T')`, which read the UTC halves of the stored
// instant straight into fields the recruiter reads on their own clock — the
// prefill was off by the timezone offset before they changed anything.
const splitScheduledAt = splitInstant

/**
 * Three fields — a `Sheet`, same drawer-not-page call `AddCandidateSheet`
 * makes for a form this small. Pre-fills from the interview's current slot,
 * via `reset()` in an effect since (unlike `AddCandidateSheet`) the entity
 * being edited is already known when the sheet opens, not picked inside it.
 */
export function RescheduleInterviewSheet({
  interview,
  onOpenChange,
  onConfirm,
}: RescheduleInterviewSheetProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RescheduleFormInput, unknown, RescheduleValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { date: '', time: '', durationMins: 30, meetingLink: '', location: '' },
  })

  useEffect(() => {
    if (!interview) return
    const { date, time } = splitScheduledAt(interview.scheduledAt)
    reset({
      date,
      time,
      durationMins: interview.durationMins,
      meetingLink: interview.meetingLink ?? '',
      location: interview.location ?? '',
    })
  }, [interview, reset])

  function onSubmit(values: RescheduleValues) {
    if (!interview) return
    onConfirm(interview, values)
  }

  return (
    <Sheet
      open={interview !== null}
      onOpenChange={(next) => {
        if (!next) reset({ date: '', time: '', durationMins: 30, meetingLink: '', location: '' })
        onOpenChange(next)
      }}
    >
      <SheetContent className="gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Reschedule interview</SheetTitle>
          <SheetDescription>
            {interview
              ? `Pick a new slot for the round with ${interview.candidateName}. Scorecards reset — the prior panel hasn't met yet.`
              : null}
          </SheetDescription>
        </SheetHeader>

        <form
          id="reschedule-interview-form"
          noValidate
          className="flex flex-col gap-4 overflow-y-auto p-4"
          onSubmit={handleSubmit(onSubmit)}
        >
          <SectionField htmlFor="reschedule-date" label="Date" error={errors.date?.message}>
            <Controller
              control={control}
              name="date"
              render={({ field }) => (
                <DatePicker
                  id="reschedule-date"
                  value={field.value}
                  onChange={field.onChange}
                  aria-invalid={!!errors.date}
                />
              )}
            />
          </SectionField>

          <SectionField htmlFor="reschedule-time" label="Time" error={errors.time?.message}>
            <Controller
              control={control}
              name="time"
              render={({ field }) => (
                <TimePicker
                  id="reschedule-time"
                  value={field.value}
                  onChange={field.onChange}
                  aria-invalid={!!errors.time}
                />
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="reschedule-duration"
            label="Duration (minutes)"
            error={errors.durationMins?.message}
          >
            <Input
              id="reschedule-duration"
              type="number"
              min={15}
              step={15}
              className="text-[13px]"
              aria-invalid={!!errors.durationMins}
              {...register('durationMins')}
            />
          </SectionField>

          {/* Mode is not editable here, so only the field that matches the
              round's own mode is shown. */}
          {interview?.mode === 'On-site' ? (
            <SectionField
              htmlFor="reschedule-location"
              label="Address"
              error={errors.location?.message}
              hint="Sent to the candidate and written into their calendar invite."
            >
              <Input
                id="reschedule-location"
                placeholder="Level 5, Sule Square, Yangon"
                className="text-[13px]"
                {...register('location')}
              />
            </SectionField>
          ) : interview?.mode === 'Video' ? (
            <SectionField
              htmlFor="reschedule-link"
              label="Meeting link"
              error={errors.meetingLink?.message}
              hint="Sent to the candidate and written into their calendar invite."
            >
              <Input
                id="reschedule-link"
                type="url"
                placeholder="https://meet.google.com/…"
                className="text-[13px]"
                {...register('meetingLink')}
              />
            </SectionField>
          ) : null}
        </form>

        <SheetFooter className="border-t">
          <Button
            type="submit"
            form="reschedule-interview-form"
            size="sm"
            className="text-[13px]"
            disabled={isSubmitting}
          >
            <CalendarClock />
            Save new slot
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
