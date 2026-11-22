import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api-client'
import { homeForUser, useAuth } from '@/lib/auth-context'
import { PASSWORD_HINT, strongPassword } from '@/lib/password'

const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'At least 2 characters'),
    email: z.email('Enter a valid email address'),
    password: strongPassword(),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords must match',
    path: ['confirmPassword'],
  })

type SignupValues = z.infer<typeof signupSchema>

/**
 * Candidate self-registration — same React Hook Form + Zod shape as
 * `/login`, the reference for the pattern. There's no role choice here: the
 * one destination a successful signup has is the Job Seeker portal, unlike
 * `/login` where the destination depends on a role this mock has no session
 * to check. A *hiring team's* first account is a separate flow,
 * `EmployerSignupPage` (`/signup/employer`, linked below) — it creates a
 * `Company` too, not just a user, so it can't reuse this form. Joining an
 * *existing* company's team is still invite-only from Settings, not
 * self-served.
 */
export function SignupPage() {
  const navigate = useNavigate()
  const { status, user, registerCandidate } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to={homeForUser(user)} replace />
  }

  async function onSubmit(values: SignupValues) {
    setSubmitError(null)
    try {
      await registerCandidate({ name: values.name, email: values.email, password: values.password })
      navigate('/portal', { replace: true })
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Create account</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        Candidate registration. Hiring team?{' '}
        <Link to="/signup/employer" className="underline underline-offset-4">
          Set up your company
        </Link>{' '}
        instead.
      </p>

      <Card className="mt-6">
        <CardContent>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={handleSubmit(onSubmit)}
          >
            {submitError && (
              <p className="text-[13px] text-destructive">{submitError}</p>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name" className="text-[13px]">
                Full name
              </Label>
              <Input
                id="name"
                autoComplete="name"
                aria-invalid={!!errors.name}
                {...register('name')}
              />
              {errors.name && (
                <p className="text-[13px] text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="text-[13px]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              {errors.email && (
                <p className="text-[13px] text-destructive">{errors.email.message}</p>
              )}
            </div>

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
                <p className="text-[13px] text-destructive">{errors.password.message}</p>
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

            <Button type="submit" disabled={isSubmitting}>
              Create account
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
