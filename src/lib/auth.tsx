import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AuthContext,
  type AuthContextValue,
  type AuthResponse,
  type AuthStatus,
  type SessionUser,
} from './auth-context'
import { apiFetch, setAuthToken } from './api-client'

/**
 * Session state for the whole app. The access token lives in memory only
 * (this component's state) — never `localStorage`, matching the API's own
 * token design (see `context/02_backend_architecture.md`). A hard reload
 * loses it, so on mount this silently calls `/auth/refresh` (the httpOnly
 * refresh cookie travels automatically) to rehydrate a session before
 * `status` leaves `'loading'`.
 *
 * `AuthContext`/`useAuth`/`homeForUser` live in `./auth-context` (not here)
 * — `react-refresh/only-export-components` requires a file that exports a
 * component to export *only* components, the same rule M8 already hit for
 * a lookup `Record` and a local component sharing a file with grid columns;
 * same fix here, extraction rather than a suppression comment.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  // Mirrors the token into `api-client.ts`'s module-level slot on every
  // change — see that file's own note on why `apiFetch` needs it there
  // rather than reading `useAuth()` itself.
  function applyToken(token: string | null) {
    setAuthToken(token)
  }

  useEffect(() => {
    let cancelled = false

    apiFetch<AuthResponse>('/auth/refresh', { method: 'POST' })
      .then((res) => {
        if (cancelled) return
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('unauthenticated')
      })

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      async login(email, password) {
        const res = await apiFetch<AuthResponse>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async registerCandidate(input) {
        const res = await apiFetch<AuthResponse>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async registerEmployer(input) {
        const res = await apiFetch<AuthResponse>('/auth/register/employer', {
          method: 'POST',
          body: JSON.stringify(input),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async acceptInvite(token, password) {
        const res = await apiFetch<AuthResponse>('/auth/accept-invite', {
          method: 'POST',
          body: JSON.stringify({ token, password }),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async forgotPassword(email) {
        await apiFetch<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        })
      },
      async resetPassword(token, password) {
        const res = await apiFetch<AuthResponse>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token, password }),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async verifyEmail(token) {
        const res = await apiFetch<AuthResponse>('/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token }),
        })
        applyToken(res.accessToken)
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      },
      async resendVerification() {
        await apiFetch<{ message: string }>('/auth/resend-verification', { method: 'POST' })
      },
      async changePassword(currentPassword, newPassword) {
        // The API signs out every other session and returns a fresh token
        // pair for this one — swap the token in, or the next request would
        // go out with an access token whose session was just revoked.
        const res = await apiFetch<AuthResponse>('/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        })
        applyToken(res.accessToken)
        setUser(res.user)
      },
      async logout() {
        // The token is still set at this point, so `apiFetch` attaches it
        // automatically — clear it only after the request is sent.
        await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {
          // Best-effort — even if this fails (e.g. token already expired),
          // the FE still forgets the session below.
        })
        applyToken(null)
        setUser(null)
        setStatus('unauthenticated')
      },
    }),
    [status, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
