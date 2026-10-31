import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { homeForUser, useAuth } from '@/lib/auth-context'

type State = 'verifying' | 'done' | 'failed'

/**
 * Lands here from the link sent on register. Unlike `/reset-password` and
 * `/accept-invite` there is nothing to fill in — the token in the URL is the
 * whole submission — so this verifies on mount and shows the outcome.
 *
 * It does not redirect on success. Someone who opened the link in a second
 * browser, or on their phone, shouldn't be dropped into a portal they didn't
 * ask for; the button below is there when they want it.
 */
export function VerifyEmailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { user, verifyEmail } = useAuth()

  const [state, setState] = useState<State>(token ? 'verifying' : 'failed')
  const [error, setError] = useState<string | null>(
    token ? null : 'This confirmation link is missing its token.',
  )

  // React 18 mounts effects twice in development. Verification is
  // single-use — the second call would 401 against a token the first one
  // just consumed and report failure for a link that actually worked.
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true

    verifyEmail(token)
      .then(() => setState('done'))
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'Something went wrong confirming your email. Try again.',
        )
        setState('failed')
      })
  }, [token, verifyEmail])

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">
        {state === 'done' ? 'Email confirmed' : 'Confirming your email'}
      </h1>
      <p className="pt-1.5 text-[13px] text-muted-foreground">
        {state === 'verifying' && 'One moment…'}
        {state === 'done' && 'Thanks — your address is confirmed. You can apply to jobs now.'}
        {state === 'failed' && 'We could not confirm this address.'}
      </p>

      <Card className="mt-6">
        <CardContent className="flex flex-col gap-4">
          {state === 'failed' && error && (
            <p className="text-[13px] text-destructive">{error}</p>
          )}

          {state === 'failed' && (
            <p className="text-[13px] text-muted-foreground">
              Confirmation links expire after 3 days and can only be used once. Sign in and
              use the "Resend" button on the banner to get a fresh one.
            </p>
          )}

          {state === 'done' && user && (
            <Button onClick={() => navigate(homeForUser(user), { replace: true })}>
              Go to your portal
            </Button>
          )}
        </CardContent>
      </Card>

      <p className="pt-4 text-[13px] text-muted-foreground">
        <Link to="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </section>
  )
}
