import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  CAREERS_URL_PREFIX,
  COMPANY_PLANS,
  type CompanyPlan,
} from '@/features/admin/companies/api'
import { ApiError } from '@/lib/api-client'
import { homeForUser, useAuth } from '@/lib/auth-context'
import { PASSWORD_HINT, strongPassword } from '@/lib/password'

const employerSignupSchema = z
  .object({
    companyName: z.string().trim().min(2, 'At least 2 characters'),
    careersSlug: z
      .string()
      .trim()
      .min(2, 'At least 2 characters')
      .regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers, and hyphens only'),
    website: z.url('Enter a full URL, including https://'),
    headquarters: z.string().trim().min(2, 'At least 2 characters'),
    supportEmail: z.email('Enter a valid work email'),
    plan: z.enum(COMPANY_PLANS),
    adminName: z.string().trim().min(2, 'At least 2 characters'),
    adminEmail: z.email('Enter a valid email address'),
    password: strongPassword(),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords must match',
    path: ['confirmPassword'],
  })

type EmployerSignupValues = z.infer<typeof employerSignupSchema>

/**
 * Creates a `Company` and its first admin, the gap the context doc flagged
 * once M6 reopened it: the pricing tiers on `/employers` used to link
 * straight to `/admin/jobs/new` because there was no way to actually create a
 * `Company` — `companies.ts`'s rows were hardcoded seed data. This is that
 * missing step, same React Hook Form + Zod shape as `/login`/`/signup`.
 *
 * `plan` defaults from whichever pricing tier CTA was clicked
 * (`navigate(..., { state: { plan } })`, the same `location.state` hand-off
 * `NewInterviewPage` already uses for a pre-selected candidate), falling back
 * to `Starter` when this page is reached directly.
 *
 * On submit, the new admin lands straight in `/admin` — no `state:
 * { companyId }` hand-off needed anymore, `AdminLayout` reads it off the
 * session `registerEmployer` just created, the same way it reads a normal
 * staff login's `companyId`.
 */
export function EmployerSignupPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { status, user, registerEmployer } = useAuth()
  const initialPlan = (location.state as { plan?: CompanyPlan } | null)?.plan
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmployerSignupValues>({
    resolver: zodResolver(employerSignupSchema),
    defaultValues: {
      companyName: '',
      careersSlug: '',
      website: '',
      headquarters: '',
      supportEmail: '',
      plan: initialPlan ?? 'Starter',
      adminName: '',
      adminEmail: '',
      password: '',
      confirmPassword: '',
    },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to={homeForUser(user)} replace />
  }

  async function onSubmit(values: EmployerSignupValues) {
    setSubmitError(null)
    try {
      await registerEmployer({
        companyName: values.companyName,
        careersSlug: values.careersSlug,
        website: values.website,
        headquarters: values.headquarters,
        supportEmail: values.supportEmail,
        plan: values.plan,
        adminName: values.adminName,
        adminEmail: values.adminEmail,
        password: values.password,
      })
      navigate('/admin', { replace: true })
    } catch (error) {
      // Both uniqueness checks (`careersSlug`, `adminEmail`) can only be done
      // server-side now — the API returns 409 with a message identifying
      // which one, so the same field-level errors this form always showed
      // still land on the right field, just from a real source of truth
      // instead of the in-memory `slugTaken()` pre-check this replaces.
      if (error instanceof ApiError && error.status === 409) {
        if (error.message.includes('careers URL')) {
          setError('careersSlug', { message: error.message })
        } else {
          setError('adminEmail', { message: error.message })
        }
        return
      }
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Set up your company</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        Creates your company's workspace and your own admin account. Looking
        to apply for a job instead?{' '}
        <Link to="/signup" className="underline underline-offset-4">
          Create a candidate account
        </Link>
        .
      </p>

      <Card className="mt-6">
        <CardContent>
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={handleSubmit(onSubmit)}
          >
            {submitError && (
              <p className="text-[13px] text-destructive">{submitError}</p>
            )}

            <div className="flex flex-col gap-4">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Company
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="companyName" className="text-[13px]">
                    Company name
                  </Label>
                  <Input
                    id="companyName"
                    aria-invalid={!!errors.companyName}
                    {...register('companyName')}
                  />
                  {errors.companyName && (
                    <p className="text-[13px] text-destructive">
                      {errors.companyName.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="careersSlug" className="text-[13px]">
                    Careers page
                  </Label>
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
                  {errors.careersSlug && (
                    <p className="text-[13px] text-destructive">
                      {errors.careersSlug.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="website" className="text-[13px]">
                  Website
                </Label>
                <Input
                  id="website"
                  type="url"
                  placeholder="https://"
                  aria-invalid={!!errors.website}
                  {...register('website')}
                />
                {errors.website && (
                  <p className="text-[13px] text-destructive">
                    {errors.website.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="headquarters" className="text-[13px]">
                    Headquarters
                  </Label>
                  <Input
                    id="headquarters"
                    aria-invalid={!!errors.headquarters}
                    {...register('headquarters')}
                  />
                  {errors.headquarters && (
                    <p className="text-[13px] text-destructive">
                      {errors.headquarters.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="supportEmail" className="text-[13px]">
                    Support email
                  </Label>
                  <Input
                    id="supportEmail"
                    type="email"
                    aria-invalid={!!errors.supportEmail}
                    {...register('supportEmail')}
                  />
                  {errors.supportEmail && (
                    <p className="text-[13px] text-destructive">
                      {errors.supportEmail.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="plan" className="text-[13px]">
                  Plan
                </Label>
                <Controller
                  control={control}
                  name="plan"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="plan" className="w-full text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COMPANY_PLANS.map((plan) => (
                          <SelectItem key={plan} value={plan} className="text-[13px]">
                            {plan}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t pt-5">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Your account
              </p>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="adminName" className="text-[13px]">
                  Full name
                </Label>
                <Input
                  id="adminName"
                  autoComplete="name"
                  aria-invalid={!!errors.adminName}
                  {...register('adminName')}
                />
                {errors.adminName && (
                  <p className="text-[13px] text-destructive">
                    {errors.adminName.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="adminEmail" className="text-[13px]">
                  Work email
                </Label>
                <Input
                  id="adminEmail"
                  type="email"
                  autoComplete="email"
                  aria-invalid={!!errors.adminEmail}
                  {...register('adminEmail')}
                />
                {errors.adminEmail && (
                  <p className="text-[13px] text-destructive">
                    {errors.adminEmail.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password" className="text-[13px]">
                    Password
                  </Label>
                  <PasswordInput
                    id="password"
                    autoComplete="new-password"
                    aria-invalid={!!errors.password}
                    {...register('password')}
                  />
                  {errors.password ? (
                    <p className="text-[13px] text-destructive">
                      {errors.password.message}
                    </p>
                  ) : (
                    // Shown up front, not only after a rejection — rules you
                    // discover by failing them are rules you resent.
                    <p className="text-[12px] text-muted-foreground">{PASSWORD_HINT}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="confirmPassword" className="text-[13px]">
                    Confirm password
                  </Label>
                  <PasswordInput
                    id="confirmPassword"
                    autoComplete="new-password"
                    aria-invalid={!!errors.confirmPassword}
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword && (
                    <p className="text-[13px] text-destructive">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <Button type="submit" disabled={isSubmitting}>
              Create company
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="pt-4 text-[13px] text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </section>
  )
}
