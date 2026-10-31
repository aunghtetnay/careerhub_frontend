import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { SectionField, SectionCard } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { ApiError } from '@/lib/api-client'
import { CAREERS_URL_PREFIX, useCompany, useUpdateCompany } from '@/features/admin/companies/api'

const ABOUT_MAX = 280

/**
 * Same React Hook Form + Zod shape as `features/auth/login-page.tsx`, which is
 * the reference for the pattern. The difference here is that the form is
 * long-lived and pre-filled, so it tracks `isDirty` to decide whether Save and
 * Reset are live.
 */
const companyProfileSchema = z.object({
  companyName: z.string().trim().min(2, 'At least 2 characters'),
  careersSlug: z
    .string()
    .trim()
    .min(2, 'At least 2 characters')
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers, and hyphens only'),
  website: z.url('Enter a full URL, including https://'),
  headquarters: z.string().trim().min(2, 'At least 2 characters'),
  supportEmail: z.email('Enter a valid email address'),
  about: z
    .string()
    .trim()
    .max(ABOUT_MAX, `Keep it under ${ABOUT_MAX} characters`),
})

type CompanyProfileValues = z.infer<typeof companyProfileSchema>

/**
 * `SettingsPage` remounts this component (`key={companyId}`) whenever the
 * company switcher changes, so `CompanyProfileFormLoaded`'s `useForm`
 * initializing from `company` on mount is safe — there's no company-switch
 * case where a stale `defaultValues` could stick around.
 */
export function CompanyProfileForm() {
  const { companyId } = useCurrentCompany()
  const { data: company, isLoading, isError } = useCompany(companyId)

  if (isLoading) {
    return (
      <SectionCard title="Company profile">
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </SectionCard>
    )
  }

  if (isError || !company) {
    return (
      <SectionCard title="Company profile">
        <p className="text-[13px] text-destructive">
          Couldn't load the company profile. Try reloading the page.
        </p>
      </SectionCard>
    )
  }

  return <CompanyProfileFormLoaded company={company} />
}

function CompanyProfileFormLoaded({
  company,
}: {
  company: CompanyProfileValues & { id: string }
}) {
  const updateCompany = useUpdateCompany()
  const [saved, setSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CompanyProfileValues>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: company,
  })

  const aboutLength = watch('about').length

  async function onSubmit(values: CompanyProfileValues) {
    setSubmitError(null)
    try {
      await updateCompany.mutateAsync({ id: company.id, patch: values })
      // Resetting to the submitted values clears `isDirty` the way a save would.
      reset(values)
      setSaved(true)
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <SectionCard
      title="Company profile"
      description="Used on the public careers page and in every candidate-facing email."
      footer={
        <>
          {submitError && (
            <span className="mr-auto text-[13px] text-destructive">{submitError}</span>
          )}
          {!submitError && saved && !isDirty && (
            <span className="mr-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Check aria-hidden className="size-3.5" />
              Saved
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-[13px]"
            disabled={!isDirty}
            onClick={() => {
              reset(company)
              setSaved(false)
              setSubmitError(null)
            }}
          >
            Reset
          </Button>
          <Button
            type="submit"
            form="company-profile-form"
            size="sm"
            className="text-[13px]"
            disabled={!isDirty || isSubmitting}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form
        id="company-profile-form"
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => setSaved(false)}
      >
        <SectionField
          htmlFor="companyName"
          label="Company name"
          error={errors.companyName?.message}
        >
          <Input
            id="companyName"
            className="text-[13px]"
            aria-invalid={!!errors.companyName}
            {...register('companyName')}
          />
        </SectionField>

        <SectionField
          htmlFor="careersSlug"
          label="Careers page"
          hint="Lowercase letters, numbers, and hyphens."
          error={errors.careersSlug?.message}
        >
          <div className="flex items-center rounded-md border border-input shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
            <span className="pl-3 text-[13px] text-muted-foreground">
              {CAREERS_URL_PREFIX}
            </span>
            <Input
              id="careersSlug"
              className="border-0 bg-transparent pl-1 text-[13px] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
              aria-invalid={!!errors.careersSlug}
              {...register('careersSlug')}
            />
          </div>
        </SectionField>

        <SectionField
          htmlFor="website"
          label="Website"
          error={errors.website?.message}
        >
          <Input
            id="website"
            type="url"
            className="text-[13px]"
            aria-invalid={!!errors.website}
            {...register('website')}
          />
        </SectionField>

        <SectionField
          htmlFor="headquarters"
          label="Headquarters"
          error={errors.headquarters?.message}
        >
          <Input
            id="headquarters"
            className="text-[13px]"
            aria-invalid={!!errors.headquarters}
            {...register('headquarters')}
          />
        </SectionField>

        <SectionField
          htmlFor="supportEmail"
          label="Talent team email"
          hint="Where candidate replies land."
          error={errors.supportEmail?.message}
        >
          <Input
            id="supportEmail"
            type="email"
            className="text-[13px]"
            aria-invalid={!!errors.supportEmail}
            {...register('supportEmail')}
          />
        </SectionField>

        <SectionField
          htmlFor="about"
          label="About"
          className="sm:col-span-2"
          hint={`${aboutLength}/${ABOUT_MAX} characters. Shown at the top of the careers page.`}
          error={errors.about?.message}
        >
          <Textarea
            id="about"
            rows={3}
            className="text-[13px]"
            aria-invalid={!!errors.about}
            {...register('about')}
          />
        </SectionField>
      </form>
    </SectionCard>
  )
}
