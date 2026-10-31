import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api-client'
import { homeForUser, useAuth } from '@/lib/auth-context'
import { PASSWORD_HINT, strongPassword } from '@/lib/password'

const acceptInviteSchema = z
  .object({
    password: strongPassword(),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords must match',
    path: ['confirmPassword'],
  })

type AcceptInviteValues = z.infer<typeof acceptInviteSchema>

/**
 * Lands here from the link Settings → Team's "Invite member" (or "Resend
 * invite") emailed — same React Hook Form + Zod password/confirm shape as
 * `/signup`, minus name/email (already set by whoever invited this person).
 * `?token=` identifies which invite; a missing one is treated the same as a
 * rejected one, since the API would reject it anyway.
 */
export function AcceptInvitePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { status, user, acceptInvite } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to={homeForUser(user)} replace />
  }

  async function onSubmit(values: AcceptInviteValues) {
    if (!token) return
    setSubmitError(null)
    try {
      const signedInUser = await acceptInvite(token, values.password)
      navigate(homeForUser(signedInUser), { replace: true })
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Set your password</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        Finish joining your team's Career Hub workspace.
      </p>

      <Card className="mt-6">
        <CardContent>
          {!token ? (
            <p className="text-[13px] text-destructive">
              This invite link is missing its token. Ask whoever invited you to send it again.
            </p>
          ) : (
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={handleSubmit(onSubmit)}
            >
              {submitError && (
                <p className="text-[13px] text-destructive">{submitError}</p>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password" className="text-[13px]">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-[13px] text-destructive">{errors.password.message}</p>
                ) : (
                  <p className="text-[12px] text-muted-foreground">{PASSWORD_HINT}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="confirmPassword" className="text-[13px]">
                  Confirm password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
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
                Set password and sign in
              </Button>
            </form>
          )}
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
