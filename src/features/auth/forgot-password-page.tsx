import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate } from 'react-router-dom'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'

const forgotPasswordSchema = z.object({
  email: z.email('Enter a valid email address'),
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

/**
 * Always shows the same "check your email" message on submit, success or
 * not — the API itself never reveals whether the address has an account
 * (see `AuthService.forgotPassword`), so this page can't either.
 */
export function ForgotPasswordPage() {
  const { status, user, forgotPassword } = useAuth()
  const [submitted, setSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  if (status === 'authenticated' && user) {
    return <Navigate to="/login" replace />
  }

  async function onSubmit(values: ForgotPasswordValues) {
    await forgotPassword(values.email).catch(() => {
      // Deliberately swallowed — see the file-level note above.
    })
    setSubmitted(true)
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        We'll email you a link to set a new one.
      </p>

      <Card className="mt-6">
        <CardContent>
          {submitted ? (
            <p className="text-[13px] text-muted-foreground">
              If an account exists for that email, we've sent a link to reset your password.
            </p>
          ) : (
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={handleSubmit(onSubmit)}
            >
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

              <Button type="submit" disabled={isSubmitting}>
                Send reset link
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="pt-4 text-[13px] text-muted-foreground">
        <Link to="/login" className="underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </section>
  )
}
