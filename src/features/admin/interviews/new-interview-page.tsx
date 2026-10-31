import { useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ArrowLeft, Plus, X } from 'lucide-react'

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
import { SectionCard, SectionField } from '@/components/section-card'
import { TimePicker } from '@/components/time-picker'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { toInstant } from '@/lib/datetime'
import { ApiError } from '@/lib/api-client'
import { useCandidates } from '@/features/admin/candidates/api'
import { useTeamMembers } from '@/features/admin/settings/team-api'
import { PeoplePicker } from '@/components/people-picker'
import { INTERVIEW_MODES, INTERVIEW_TYPES, useCreateInterview } from './api'

const SCHEDULE_MODES = ['now', 'propose'] as const
type ScheduleMode = (typeof SCHEDULE_MODES)[number]

const scheduleInterviewSchema = z
  .object({
    candidateId: z.string().trim().min(1, 'Select a candidate'),
    type: z.enum(INTERVIEW_TYPES),
    mode: z.enum(INTERVIEW_MODES),
    scheduleMode: z.enum(SCHEDULE_MODES),
    date: z.string().trim(),
    time: z.string().trim(),
    slots: z.array(z.object({ date: z.string().trim(), time: z.string().trim() })),
    durationMins: z.coerce.number().int().min(15, 'At least 15 minutes'),
    panel: z.array(z.string()).min(1, 'Select at least one interviewer'),
    meetingLink: z.string().trim(),
    location: z.string().trim(),
  })
  // `date`/`time` (schedule-now) and `slots` (propose-times) are each
  // required only in their own mode — a single static shape can't express
  // that, so the cross-field rule lives here instead of on either field.
  .superRefine((values, ctx) => {
    // Mirrors the API's rule. An invite that says when but not where is how
    // people miss interviews they meant to attend, so the form will not let
    // one be created.
    if (values.mode === 'Video' && !values.meetingLink) {
      ctx.addIssue({
        code: 'custom',
        message: 'Add the link the candidate should join',
        path: ['meetingLink'],
      })
    }
    if (values.mode === 'On-site' && !values.location) {
      ctx.addIssue({
        code: 'custom',
        message: 'Add the address the candidate should come to',
        path: ['location'],
      })
    }
    if (values.scheduleMode === 'now') {
      if (!values.date) ctx.addIssue({ code: 'custom', message: 'Pick a date', path: ['date'] })
      if (!values.time) ctx.addIssue({ code: 'custom', message: 'Pick a time', path: ['time'] })
    } else if (!values.slots.some((slot) => slot.date && slot.time)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Add at least one proposed time',
        path: ['slots'],
      })
    }
  })

// `durationMins` is coerced from a string input to a number, so the form's
// input shape and its validated output shape differ — same reason `openings`
// needed the third `useForm` generic on the new-job page.
type ScheduleFormInput = z.input<typeof scheduleInterviewSchema>
type ScheduleValues = z.output<typeof scheduleInterviewSchema>

/**
 * Seven fields, one of them a multi-select — closer to the new-job page's
 * complexity than the add-candidate drawer's, so this is a page too.
 *
 * "Candidate" is a select over applications still active in the pipeline, the
 * same tie-in `AddCandidateSheet` uses for open requisitions: picking one
 * supplies `role`, so nothing here is typed free text that already exists
 * elsewhere in the data.
 */
export function NewInterviewPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { companyId } = useCurrentCompany()
  const { data: companyCandidates = [] } = useCandidates(companyId)
  // An interview against a candidate already through the funnel doesn't make
  // sense — Rejected is done, Hired has moved on to Onboarding.
  const eligibleCandidates = companyCandidates.filter(
    (candidate) => candidate.stage !== 'Rejected' && candidate.stage !== 'Hired',
  )

  const { data: companyTeamMembers = [] } = useTeamMembers(companyId)
  const panelNames = companyTeamMembers
    .filter((member) => member.status === 'Active')
    .map((member) => member.name)
    .sort()

  // Set when this page is reached from a candidate row's "Schedule interview"
  // action (`navigate(..., { state: { candidateId } })`) rather than the
  // sidebar/toolbar button — pre-fills the one field that action already knew
  // the answer to. Falls back to empty when reached the normal way, or when
  // the id no longer resolves to an eligible candidate.
  const preselectedCandidateId = (location.state as { candidateId?: string } | null)
    ?.candidateId
  const initialCandidateId = eligibleCandidates.some(
    (candidate) => candidate.id === preselectedCandidateId,
  )
    ? preselectedCandidateId!
    : ''

  const createInterview = useCreateInterview()

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ScheduleFormInput, unknown, ScheduleValues>({
    resolver: zodResolver(scheduleInterviewSchema),
    defaultValues: {
      candidateId: initialCandidateId,
      type: 'Technical',
      mode: 'Video',
      meetingLink: '',
      location: '',
      scheduleMode: 'now',
      date: '',
      time: '',
      slots: [{ date: '', time: '' }],
      durationMins: 30,
      panel: [],
    },
  })

  // `useWatch` rather than `watch()`: the latter returns a function React
  // Compiler cannot memoize safely, and lint escalates it once more than
  // one value depends on it.
  const scheduleMode = useWatch({ control, name: 'scheduleMode' })
  const watchedMode = useWatch({ control, name: 'mode' })
  const { fields: slotFields, append: appendSlot, remove: removeSlot } = useFieldArray({
    control,
    name: 'slots',
  })

  function onSubmit(values: ScheduleValues) {
    const candidate = eligibleCandidates.find(
      (candidate) => candidate.id === values.candidateId,
    )
    if (!candidate) {
      setSubmitError('That candidate is no longer available. Pick another.')
      return
    }

    setSubmitError(null)

    const basePayload = {
      candidateName: candidate.name,
      role: candidate.role,
      type: values.type,
      mode: values.mode,
      // Only the one that belongs to the chosen mode — sending both would
      // leave a stale address on a round that moved to video.
      ...(values.mode === 'Video'
        ? { meetingLink: values.meetingLink }
        : values.location
          ? { location: values.location }
          : {}),
      durationMins: values.durationMins,
      panel: values.panel,
      candidateId: values.candidateId,
    }

    createInterview.mutate(
      values.scheduleMode === 'now'
        ? { ...basePayload, scheduledAt: toInstant(values.date, values.time) }
        : {
            ...basePayload,
            proposedSlots: values.slots
              .filter((slot) => slot.date && slot.time)
              .map((slot) => toInstant(slot.date, slot.time)),
          },
      {
        onSuccess: () => navigate('/admin/interviews'),
        onError: (error) =>
          setSubmitError(
            error instanceof ApiError ? error.message : "Couldn't schedule this interview. Try again.",
          ),
      },
    )
  }

  return (
    <>
      <PageHeader
        title="Schedule interview"
        description="Books a round against an application already in the pipeline."
        actions={
          <Button variant="ghost" size="sm" className="text-[13px]" asChild>
            <Link to="/admin/interviews">
              <ArrowLeft />
              Cancel
            </Link>
          </Button>
        }
      />

      <SectionCard
        title="Interview details"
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
              form="schedule-interview-form"
              size="sm"
              className="text-[13px]"
              disabled={createInterview.isPending}
            >
              Schedule interview
            </Button>
          </>
        }
      >
        <form
          id="schedule-interview-form"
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
                ? 'No candidates are active in the pipeline right now.'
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

          <SectionField htmlFor="type" label="Type">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="type" className="w-full text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INTERVIEW_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-[13px]">
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField htmlFor="mode" label="Mode">
            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="mode" className="w-full text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INTERVIEW_MODES.map((mode) => (
                      <SelectItem key={mode} value={mode} className="text-[13px]">
                        {mode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>

          <SectionField htmlFor="scheduleMode" label="Scheduling" className="sm:col-span-2">
            <Controller
              control={control}
              name="scheduleMode"
              render={({ field }) => (
                <div className="inline-flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={field.value === 'now' ? 'default' : 'outline'}
                    className="text-[13px]"
                    onClick={() => field.onChange('now' satisfies ScheduleMode)}
                  >
                    Schedule now
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={field.value === 'propose' ? 'default' : 'outline'}
                    className="text-[13px]"
                    onClick={() => field.onChange('propose' satisfies ScheduleMode)}
                  >
                    Propose times to candidate
                  </Button>
                </div>
              )}
            />
          </SectionField>

          {scheduleMode === 'now' ? (
            <>
              <SectionField htmlFor="date" label="Date" error={errors.date?.message}>
                <Controller
                  control={control}
                  name="date"
                  render={({ field }) => (
                    <DatePicker
                      id="date"
                      value={field.value}
                      onChange={field.onChange}
                      aria-invalid={!!errors.date}
                    />
                  )}
                />
              </SectionField>

              <SectionField htmlFor="time" label="Time" error={errors.time?.message}>
                <Controller
                  control={control}
                  name="time"
                  render={({ field }) => (
                    <TimePicker
                      id="time"
                      value={field.value}
                      onChange={field.onChange}
                      aria-invalid={!!errors.time}
                    />
                  )}
                />
              </SectionField>
            </>
          ) : (
            <SectionField
              htmlFor="slots"
              label="Proposed times"
              className="sm:col-span-2"
              hint="The candidate picks one of these from their portal."
              error={errors.slots?.message ?? errors.slots?.root?.message}
            >
              <div className="flex flex-col gap-2">
                {slotFields.map((slot, index) => (
                  <div key={slot.id} className="flex flex-wrap items-center gap-2">
                    <div className="min-w-40 flex-1">
                      <Controller
                        control={control}
                        name={`slots.${index}.date`}
                        render={({ field }) => (
                          <DatePicker id={`slots.${index}.date`} value={field.value} onChange={field.onChange} />
                        )}
                      />
                    </div>
                    <Controller
                      control={control}
                      name={`slots.${index}.time`}
                      render={({ field }) => (
                        <TimePicker id={`slots.${index}.time`} value={field.value} onChange={field.onChange} />
                      )}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      disabled={slotFields.length === 1}
                      onClick={() => removeSlot(index)}
                      aria-label="Remove this proposed time"
                    >
                      <X />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit text-[13px]"
                  onClick={() => appendSlot({ date: '', time: '' })}
                >
                  <Plus />
                  Add another time
                </Button>
              </div>
            </SectionField>
          )}

          <SectionField
            htmlFor="durationMins"
            label="Duration (minutes)"
            className="sm:col-span-2"
            error={errors.durationMins?.message}
          >
            <Input
              id="durationMins"
              type="number"
              min={15}
              step={15}
              className="max-w-40 text-[13px]"
              aria-invalid={!!errors.durationMins}
              {...register('durationMins')}
            />
          </SectionField>

          {/* Mode-dependent, because only one of them can be right: a video
              round needs a link and an on-site one needs an address, and
              showing both invites someone to fill in the wrong one. */}
          {watchedMode === 'Video' ? (
            <SectionField
              htmlFor="meetingLink"
              label="Meeting link"
              error={errors.meetingLink?.message}
              hint="Goes in the candidate's email and their calendar invite."
            >
              <Input
                id="meetingLink"
                type="url"
                placeholder="https://meet.google.com/…"
                className="text-[13px]"
                aria-invalid={!!errors.meetingLink}
                {...register('meetingLink')}
              />
            </SectionField>
          ) : watchedMode === 'On-site' ? (
            <SectionField
              htmlFor="location"
              label="Address"
              error={errors.location?.message}
              hint="Where the candidate should come, including the floor or reception desk."
            >
              <Input
                id="location"
                placeholder="Level 5, Sule Square, Yangon"
                className="text-[13px]"
                aria-invalid={!!errors.location}
                {...register('location')}
              />
            </SectionField>
          ) : (
            <SectionField
              htmlFor="location"
              label="Phone arrangement"
              error={errors.location?.message}
              hint="Optional. Left blank, the candidate is told you will call the number on their profile."
            >
              <Input
                id="location"
                placeholder="We'll call you on +95 9…"
                className="text-[13px]"
                {...register('location')}
              />
            </SectionField>
          )}

          <SectionField
            htmlFor="panel"
            label="Panel"
            className="sm:col-span-2"
            hint="Who is interviewing."
            error={errors.panel?.message}
          >
            <Controller
              control={control}
              name="panel"
              render={({ field }) => (
                <PeoplePicker
                  names={panelNames}
                  selected={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </SectionField>
        </form>
      </SectionCard>
    </>
  )
}
