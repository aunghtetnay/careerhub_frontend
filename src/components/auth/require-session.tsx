import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { homeForUser, useAuth, type UserType } from '@/lib/auth-context'

type RequireSessionProps = {
  types: UserType[]
  children: ReactNode
}

/**
 * Guards a branch root (`/portal`, `/admin`, `/platform`) — no session →
 * `/login`; signed in but the wrong `type` → that type's own home, matching
 * the "no session → /login; wrong role → that role's home" rule `routes/
 * index.tsx`'s own long-standing TODO(auth) comment already spelled out.
 *
 * While the boot-time silent refresh (`AuthProvider`) is still resolving,
 * renders nothing rather than redirecting early — otherwise a signed-in user
 * hitting a hard reload would flash through `/login` before the session
 * finishes rehydrating.
 */
export function RequireSession({ types, children }: RequireSessionProps) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') return null

  if (status === 'unauthenticated' || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!types.includes(user.type)) {
    return <Navigate to={homeForUser(user)} replace />
  }

  return children
}
