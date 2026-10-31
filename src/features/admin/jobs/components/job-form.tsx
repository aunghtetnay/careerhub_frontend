import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LocationCombobox } from '@/components/location-combobox'
import { SectionField } from '@/components/section-card'
import {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  SALARY_CURRENCIES,
  WORK_MODES,
  type NewJobInput,
} from '../api'
import { jobFormSchema, type JobFormInput, type JobFormValues } from './job-form-schema'
import { RequirementListInput } from './requirement-list-input'
import { ScreeningQuestionsInput } from './screening-questions-input'

type JobFormProps = {
  formId: string
  defaultValues: JobFormInput
  onSubmit: (values: NewJobInput) => void
}

/**
 * Shared by `NewJobPage` and `EditJobPage` — same nine fields either way, the
 * "new page, not a drawer" threshold from the request that started this
 * screen (M3g). `defaultValues` re-syncs via `reset()` whenever its
 * reference changes, the same "prefill from data that arrives after mount"
 * pattern `RescheduleInterviewSheet` already uses — the
 * create page's `defaultValues` is a stable static object (effectively a
 * no-op reset on mount), the edit page's arrives once `useJob(id)` resolves.
 */
export function JobForm({ formId, defaultValues, onSubmit }: JobFormProps) {

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobFormInput, unknown, JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues,
  })

  useEffect(() => {
    reset(defaultValues)
  }, [defaultValues, reset])

  function submit(values: JobFormValues) {
    onSubmit({
      ...values,
      tags: values.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    })
  }

  return (
    <form
      id={formId}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(submit)}
    >
      <SectionField
        htmlFor="title"
        label="Job title"
        className="sm:col-span-2"
        error={errors.title?.message}
      >
        <Input
          id="title"
          className="text-[13px]"
          aria-invalid={!!errors.title}
          {...register('title')}
        />
      </SectionField>

      <SectionField
        htmlFor="department"
        label="Department"
        error={errors.department?.message}
      >
        <Input
          id="department"
          className="text-[13px]"
          aria-invalid={!!errors.department}
          {...register('department')}
        />
      </SectionField>

      <SectionField
        htmlFor="location"
        label="Location"
        error={errors.location?.message}
      >
        <Controller
          control={control}
          name="location"
          render={({ field }) => (
            <LocationCombobox
              id="location"
              value={field.value ?? ''}
              onChange={field.onChange}
              invalid={!!errors.location}
            />
          )}
        />
      </SectionField>

      <SectionField htmlFor="workMode" label="Work mode">
        <Controller
          control={control}
          name="workMode"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="workMode" className="w-full text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WORK_MODES.map((mode) => (
                  <SelectItem key={mode} value={mode} className="text-[13px]">
                    {mode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </SectionField>

      <SectionField htmlFor="employmentType" label="Employment type">
        <Controller
          control={control}
          name="employmentType"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="employmentType" className="w-full text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMPLOYMENT_TYPES.map((type) => (
                  <SelectItem key={type} value={type} className="text-[13px]">
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </SectionField>


      {/* Salary is optional on purpose — plenty of postings in this market
          quote nothing, and forcing a number would produce invented ones.
          Both bounds together read as a band; either alone reads as "from" /
          "up to" (see `formatSalary`). */}
      <SectionField
        htmlFor="salaryMin"
        label="Salary from"
        error={errors.salaryMin?.message}
      >
        <Input
          id="salaryMin"
          type="number"
          min={0}
          step={50000}
          placeholder="Optional"
          className="text-[13px]"
          aria-invalid={!!errors.salaryMin}
          {...register('salaryMin')}
        />
      </SectionField>

      <SectionField
        htmlFor="salaryMax"
        label="Salary to"
        error={errors.salaryMax?.message}
      >
        <Input
          id="salaryMax"
          type="number"
          min={0}
          step={50000}
          placeholder="Optional"
          className="text-[13px]"
          aria-invalid={!!errors.salaryMax}
          {...register('salaryMax')}
        />
      </SectionField>

      <SectionField htmlFor="salaryCurrency" label="Currency">
        <Controller
          control={control}
          name="salaryCurrency"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="salaryCurrency" className="w-full text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SALARY_CURRENCIES.map((currency) => (
                  <SelectItem key={currency} value={currency} className="text-[13px]">
                    {currency}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </SectionField>

      <SectionField
        htmlFor="closingDate"
        label="Applications close"
        error={errors.closingDate?.message}
      >
        {/* `min` stops the date picker offering the past at all, which is
            better than letting someone choose one and then refusing it. It
            is a hint, not enforcement — the API is. */}
        <Input
          id="closingDate"
          type="date"
          min={new Date().toISOString().slice(0, 10)}
          className="text-[13px]"
          aria-invalid={!!errors.closingDate}
          {...register('closingDate')}
        />
      </SectionField>

      <SectionField
        htmlFor="openings"
        label="Openings"
        error={errors.openings?.message}
      >
        <Input
          id="openings"
          type="number"
          min={1}
          className="text-[13px]"
          aria-invalid={!!errors.openings}
          {...register('openings')}
        />
      </SectionField>

      <SectionField htmlFor="status" label="Status">
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="status" className="w-full text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {JOB_STATUSES.map((status) => (
                  <SelectItem key={status} value={status} className="text-[13px]">
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </SectionField>

      <SectionField
        htmlFor="tags"
        label="Tags"
        hint="Comma-separated, e.g. React, Senior."
        className="sm:col-span-2"
      >
        <Input id="tags" className="text-[13px]" {...register('tags')} />
      </SectionField>

      <SectionField
        htmlFor="requirements"
        label="Requirements"
        hint="Add one at a time — e.g. &ldquo;Bachelor's degree in Accounting&rdquo;."
        className="sm:col-span-2"
      >
        <Controller
          control={control}
          name="requirements"
          render={({ field }) => (
            <RequirementListInput
              id="requirements"
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </SectionField>

      <SectionField
        htmlFor="questions"
        label="Screening questions"
        hint="Candidates answer these in the apply dialog. Answers show on their application."
        className="sm:col-span-2"
        error={errors.questions?.message ?? errors.questions?.root?.message}
      >
        <Controller
          control={control}
          name="questions"
          render={({ field }) => (
            <ScreeningQuestionsInput
              value={field.value}
              onChange={field.onChange}
              errorFor={(index) => {
                const questionErrors = errors.questions?.[index]
                return questionErrors?.prompt?.message ?? questionErrors?.options?.message
              }}
            />
          )}
        />
      </SectionField>
    </form>
  )
}
