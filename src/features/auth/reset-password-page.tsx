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

const resetPasswordSchema = z
  .object({
    password: strongPassword(),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords must match',
    path: ['confirmPassword'],
  })

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

/**
 * Lands here from the link `/forgot-password` emailed — same password/confirm
 * shape as `/accept-invite`, and the same "missing/invalid token looks like
 * any other rejection" treatment.
 */
export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { status, user, resetPassword } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to={homeForUser(user)} replace />
  }

  async function onSubmit(values: ResetPasswordValues) {
    if (!token) return
    setSubmitError(null)
    try {
      const signedInUser = await resetPassword(token, values.password)
      navigate(homeForUser(signedInUser), { replace: true })
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        Choose a new password for your account.
      </p>

      <Card className="mt-6">
        <CardContent>
          {!token ? (
            <p className="text-[13px] text-destructive">
              This reset link is missing its token. Request a new one below.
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
                  New password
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
                  Confirm new password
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
        <Link to="/forgot-password" className="underline underline-offset-4">
          Request a new link
        </Link>{' '}
        ·{' '}
        <Link to="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </section>
  )
}
