import { useState } from 'react'
import { MailWarning } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { useAuth } from '@/lib/auth-context'

type Sent = 'idle' | 'sending' | 'sent' | 'failed'

/**
 * Shown across the portal until the address is confirmed. Renders nothing
 * otherwise, so it can sit unconditionally in the layout.
 *
 * States what is actually blocked rather than nagging in the abstract —
 * everything except Apply still works, and a banner that implies the whole
 * account is frozen would be a lie.
 */
export function VerifyEmailBanner() {
  const { user, resendVerification } = useAuth()
  const [sent, setSent] = useState<Sent>('idle')
  const [error, setError] = useState<string | null>(null)

  if (!user || user.emailVerified) return null

  async function handleResend() {
    setSent('sending')
    setError(null)
    try {
      await resendVerification()
      setSent('sent')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Couldn't send a new link. Try again.")
      setSent('failed')
    }
  }

  return (
    <div className="border-b border-amber-300/60 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-950/40">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <MailWarning aria-hidden className="size-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p className="min-w-0 flex-1 text-[13px] text-amber-900 dark:text-amber-100">
          {sent === 'sent' ? (
            <>
              A new confirmation link is on its way to{' '}
              <span className="font-medium">{user.email}</span>.
            </>
          ) : (
            <>
              Confirm <span className="font-medium">{user.email}</span> to start applying. You
              can browse and save jobs in the meantime.
            </>
          )}
        </p>
        {error && <span className="text-[13px] text-destructive">{error}</span>}
        {sent !== 'sent' && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 shrink-0 text-[13px]"
            disabled={sent === 'sending'}
            onClick={() => void handleResend()}
          >
            {sent === 'sending' ? 'Sending…' : 'Resend'}
          </Button>
        )}
      </div>
    </div>
  )
}
