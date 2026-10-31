import { type ChangeEvent, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Camera, Check, FileText, Plus, X } from 'lucide-react'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/page-header'
import { SectionCard, SectionField } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { PersonAvatar } from '@/components/data-table'
import { SALARY_CURRENCIES } from '@/features/marketing/data/jobs'
import { JobPreferencesSection } from './components/job-preferences-section'
import { SkillsInput } from './components/skills-input'
import {
  type Profile,
  avatarFileProblem,
  resumeFileProblem,
  useMyProfile,
  useRemoveAvatar,
  useUpdateProfile,
  useUploadAvatar,
  useUploadResume,
} from './data/api'

const profileSchema = z.object({
  // Digits, spaces and the usual separators only. It used to be a bare
  // length check, so "abcdefg" passed.
  phone: z
    .string()
    .trim()
    .min(7, 'Enter at least 7 digits')
    .regex(/^[0-9+\-()\s]+$/, 'Numbers only — you can use + ( ) and spaces')
    .refine((value) => (value.match(/\d/g) ?? []).length >= 7, 'Enter at least 7 digits'),
  location: z.string().trim().min(2, 'At least 2 characters'),
  headline: z.string().trim().min(2, 'At least 2 characters').max(160, 'Keep it under 160 characters'),
  // Both optional — blank means "not stated" and is sent as `null`. Kept as
  // strings in the form (a cleared number input is `''`, not a number) and
  // converted in `onSubmit`. Bounds mirror `UpdateProfileDto`.
  position: z.string().trim().max(120, 'Keep it under 120 characters'),
  expectedSalary: z
    .string()
    .trim()
    .regex(/^\d*$/, 'Whole number, no commas')
    .refine((value) => value === '' || Number(value) <= 2_000_000_000, 'That looks too high'),
  expectedSalaryCurrency: z.enum(SALARY_CURRENCIES),
  // One comma-separated field on screen, an array on the wire — the same
  // shape the admin job form's `tags` already uses.
  // An array of chips, not a comma-separated string — see `SkillsInput`.
  skills: z.array(z.string().trim().min(1).max(40)).max(30),
  // A link row is optional: an empty one is dropped on submit rather than
  // blocking the save, which is what "Link field should be optional" means
  // in practice — you can add a row, change your mind, and still save.
  // The label went entirely; it is derived from the URL's host on submit.
  links: z.array(
    z.object({
      url: z
        .string()
        .trim()
        .refine(
          (value) => value === '' || /^https?:\/\/\S+\.\S+/.test(value),
          'Start with https:// and include a domain, e.g. https://github.com/you',
        ),
    }),
  ),
})

type ProfileValues = z.infer<typeof profileSchema>

export function SeekerProfilePage() {
  const { data: profile, isLoading, isError } = useMyProfile()
  const { hash } = useLocation()

  // The account menu's "Résumé" item links to `#resume`. The router doesn't
  // scroll to hashes itself, and the card's position shifts once the form
  // above it loads, so scroll after loading settles.
  useEffect(() => {
    if (hash && !isLoading) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [hash, isLoading])

  return (
    <>
      <PageHeader
        title="Profile"
        description="Résumé, contact details, and job preferences — what recruiters see when you apply, and what we match jobs against."
      />

      <div className="flex flex-col gap-4">
        <PhotoCard profile={profile} />

        {isLoading ? (
          <SectionCard title="About you">
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          </SectionCard>
        ) : isError || !profile ? (
          <SectionCard title="About you">
            <p className="text-[13px] text-destructive">
              Couldn't load your profile. Try reloading the page.
            </p>
          </SectionCard>
        ) : (
          <ProfileForm profile={profile} />
        )}

        <div id="resume" className="scroll-mt-20">
          <ResumeCard profile={profile} />
        </div>

        <JobPreferencesSection />
      </div>
    </>
  )
}

/** "github.com/you" → "github.com". Falls back to the raw value if it will
 * not parse, so a link is never silently dropped for want of a label. */
function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.slice(0, 60)
  }
}

function ProfileForm({ profile }: { profile: Profile }) {
  const [saved, setSaved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const updateProfile = useUpdateProfile()

  const defaultValues: ProfileValues = {
    phone: profile.phone ?? '',
    location: profile.location ?? '',
    headline: profile.headline ?? '',
    position: profile.position ?? '',
    expectedSalary: profile.expectedSalary == null ? '' : String(profile.expectedSalary),
    expectedSalaryCurrency: profile.expectedSalaryCurrency,
    skills: profile.skills,
    links: profile.links.map((link) => ({ url: link.url })),
  }

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues,
    // Errors appear when you leave a field, not only when you hit Save. The
    // default (`onSubmit`) meant a phone or link mistake stayed invisible
    // until the very end, which is what the UAT flagged twice.
    mode: 'onTouched',
  })

  const { fields: linkFields, append: appendLink, remove: removeLink } = useFieldArray({
    control,
    name: 'links',
  })

  async function onSubmit(values: ProfileValues) {
    setSubmitError(null)
    try {
      await updateProfile.mutateAsync({
        ...values,
        position: values.position || null,
        expectedSalary: values.expectedSalary === '' ? null : Number(values.expectedSalary),
        skills: values.skills,
        // Empty rows are dropped rather than rejected, and the label — which
        // the form no longer asks for — is derived from the host, so the
        // recruiter's drawer still shows "github.com" rather than a raw URL.
        links: values.links
          .map((link) => link.url.trim())
          .filter(Boolean)
          .map((url) => ({ label: hostLabel(url), url })),
      })
      reset(values)
      setSaved(true)
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : "Couldn't save your profile. Try again.",
      )
    }
  }

  return (
    <SectionCard
      title="About you"
      description="Shown to recruiters when you apply."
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
              reset(defaultValues)
              setSaved(false)
              setSubmitError(null)
            }}
          >
            Reset
          </Button>
          <Button
            type="submit"
            form="seeker-profile-form"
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
        id="seeker-profile-form"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => setSaved(false)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SectionField htmlFor="name" label="Full name">
            <Input id="name" className="text-[13px]" defaultValue={profile.name} disabled readOnly />
          </SectionField>

          <SectionField htmlFor="email" label="Email">
            <Input id="email" className="text-[13px]" defaultValue={profile.email} disabled readOnly />
          </SectionField>

          <SectionField htmlFor="phone" label="Phone" required error={errors.phone?.message}>
            <Input
              id="phone"
              type="tel"
              className="text-[13px]"
              aria-invalid={!!errors.phone}
              {...register('phone')}
            />
          </SectionField>

          <SectionField htmlFor="location" label="Location" required error={errors.location?.message}>
            <Input
              id="location"
              className="text-[13px]"
              aria-invalid={!!errors.location}
              {...register('location')}
            />
          </SectionField>

          <SectionField
            htmlFor="position"
            label="Position"
            hint="The role you hold now, or the one you're after."
            error={errors.position?.message}
          >
            <Input
              id="position"
              placeholder="e.g. Frontend Developer"
              className="text-[13px]"
              aria-invalid={!!errors.position}
              {...register('position')}
            />
          </SectionField>

          <SectionField
            htmlFor="expectedSalary"
            label="Expected salary"
            hint="Per month. Optional — recruiters see it on your application."
            error={errors.expectedSalary?.message}
          >
            <div className="flex gap-2">
              <Input
                id="expectedSalary"
                type="number"
                inputMode="numeric"
                min={0}
                step={50000}
                placeholder="e.g. 1500000"
                className="min-w-0 flex-1 text-[13px]"
                aria-invalid={!!errors.expectedSalary}
                {...register('expectedSalary')}
              />
              <Controller
                control={control}
                name="expectedSalaryCurrency"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      setSaved(false)
                    }}
                  >
                    <SelectTrigger aria-label="Currency" className="w-24 text-[13px]">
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
            </div>
          </SectionField>

          <SectionField
            htmlFor="skills"
            label="Skills"
            className="sm:col-span-2"
            error={errors.skills?.message}
          >
            <Controller
              control={control}
              name="skills"
              render={({ field }) => (
                <SkillsInput
                  id="skills"
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next)
                    setSaved(false)
                  }}
                />
              )}
            />
          </SectionField>

          <SectionField
            htmlFor="headline"
            label="Headline"
            required
            className="sm:col-span-2"
            hint="One line recruiters see before opening your profile."
            error={errors.headline?.message}
          >
            <Textarea
              id="headline"
              rows={2}
              className="text-[13px]"
              aria-invalid={!!errors.headline}
              {...register('headline')}
            />
          </SectionField>
        </div>

        <SectionField
          htmlFor="links"
          label="Links"
          hint="Optional. Portfolio, LinkedIn, or anything else worth sharing — an empty row is ignored."
        >
          <div className="flex flex-col gap-2">
            {linkFields.map((field, index) => (
              <div key={field.id} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <div className="min-w-48 flex-1">
                    <Input
                      placeholder="https://github.com/you"
                      className="text-[13px]"
                      aria-invalid={!!errors.links?.[index]?.url}
                      {...register(`links.${index}.url`)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    onClick={() => removeLink(index)}
                    aria-label="Remove this link"
                  >
                    <X />
                  </Button>
                </div>
                {/* Per-row, so three links with one bad URL says which. */}
                {errors.links?.[index]?.url ? (
                  <p className="text-[11px] text-destructive">
                    {errors.links[index]?.url?.message}
                  </p>
                ) : null}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit text-[13px]"
              onClick={() => appendLink({ url: '' })}
            >
              <Plus />
              Add a link
            </Button>
          </div>
        </SectionField>
      </form>
    </SectionCard>
  )
}

function ResumeCard({ profile }: { profile: Profile | undefined }) {
  const [error, setError] = useState<string | null>(null)
  const uploadResume = useUploadResume()

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    // Type and size are checked here as well as inside the upload, so a
    // wrong file is refused instantly instead of after a round trip.
    const problem = resumeFileProblem(file)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    uploadResume.mutate(file, {
      onError: (uploadError) =>
        setError(
          uploadError instanceof ApiError || uploadError instanceof Error
            ? uploadError.message
            : "Couldn't upload your résumé. Try again.",
        ),
    })
  }

  return (
    <SectionCard
      title="Résumé"
      description="Sent with your applications, unless you upload a different one for a specific job."
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText aria-hidden className="size-4 text-muted-foreground" />
            <span className="text-[13px] font-medium">
              {profile?.resumeFileName ?? 'No résumé uploaded yet'}
            </span>
          </div>
          <Button variant="outline" size="sm" className="text-[13px]" asChild>
            <label>
              {uploadResume.isPending ? 'Uploading…' : profile?.resumeFileName ? 'Replace' : 'Upload'}
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                className="sr-only"
                disabled={uploadResume.isPending}
                onChange={handleFileChange}
              />
            </label>
          </Button>
        </div>
        {error && <p className="text-[13px] text-destructive">{error}</p>}
      </div>
    </SectionCard>
  )
}

/**
 * Profile photo — shown to recruiters on the candidate drawer and to the
 * candidate in the account menu. Uploads straight to R2 like the résumé;
 * type and size are checked here first so a wrong file fails instantly
 * instead of after a round trip.
 */
function PhotoCard({ profile }: { profile: Profile | undefined }) {
  const [error, setError] = useState<string | null>(null)
  const uploadAvatar = useUploadAvatar()
  const removeAvatar = useRemoveAvatar()
  const busy = uploadAvatar.isPending || removeAvatar.isPending

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const problem = avatarFileProblem(file)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    uploadAvatar.mutate(file, {
      onError: (uploadError) =>
        setError(
          uploadError instanceof ApiError && uploadError.status === 503
            ? "Photo upload isn't available right now. Try again later."
            : uploadError instanceof Error
              ? uploadError.message
              : "Couldn't upload your photo. Try again.",
        ),
    })
  }

  return (
    <SectionCard title="Photo" description="Helps recruiters put a face to your application.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-fit">
          <PersonAvatar
            name={profile?.name ?? ''}
            imageUrl={profile?.avatarUrl}
            className="size-20 text-xl ring-4"
          />
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70 text-[11px] font-medium">
              …
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" asChild>
              <label className={busy ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
                <Camera />
                {uploadAvatar.isPending ? 'Uploading…' : profile?.avatarUrl ? 'Change photo' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={busy}
                  onChange={handleFileChange}
                />
              </label>
            </Button>
            {profile?.avatarUrl && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[13px] text-muted-foreground"
                disabled={busy}
                onClick={() => {
                  setError(null)
                  removeAvatar.mutate(undefined, {
                    onError: () => setError("Couldn't remove your photo. Try again."),
                  })
                }}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">JPG, PNG, or WebP · up to 2 MB · square works best</p>
          {error && <p className="text-[13px] text-destructive">{error}</p>}
        </div>
      </div>
    </SectionCard>
  )
}
