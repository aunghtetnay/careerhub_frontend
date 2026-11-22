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

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'At least 8 characters'),
})

type LoginValues = z.infer<typeof loginSchema>

/**
 * Candidates and hiring teams use the same door — the API resolves *which*
 * role a session belongs to, and this redirects by whatever it returns
 * (staff → /admin, candidates → /portal, platform operators → /platform).
 */
export function LoginPage() {
  const navigate = useNavigate()
  const { status, user, login } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to={homeForUser(user)} replace />
  }

  async function onSubmit(values: LoginValues) {
    setSubmitError(null)
    try {
      const signedInUser = await login(values.email, values.password)
      navigate(homeForUser(signedInUser), { replace: true })
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      )
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        Candidates and hiring teams use the same door.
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
                <p className="text-[13px] text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-[13px]">
                  Password
                </Label>
                <Link
                  to="/forgot-password"
                  className="text-[13px] text-muted-foreground underline underline-offset-4"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-[13px] text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting}>
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="pt-4 text-[13px] text-muted-foreground">
        No account?{' '}
        <Link to="/signup" className="underline underline-offset-4">
          Create one
        </Link>
      </p>
    </section>
  )
}
