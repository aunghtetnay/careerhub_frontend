import { createContext, useContext } from 'react'
import type { CompanyPlan } from '@/features/admin/companies/api'

export const USER_TYPES = ['CANDIDATE', 'STAFF', 'PLATFORM_OPERATOR'] as const
export type UserType = (typeof USER_TYPES)[number]

export const STAFF_ROLES = ['ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export type SessionUser = {
  id: string
  name: string
  email: string
  type: UserType
  companyId: string | null
  staffRole: StaffRole | null
  /** False until the address is confirmed from the emailed link. Drives the
   * portal banner, and warns the Apply flow that the API will refuse. */
  emailVerified: boolean
}

export type AuthResponse = { accessToken: string; user: SessionUser }

export type RegisterCandidateInput = { name: string; email: string; password: string }

export type RegisterEmployerInput = {
  companyName: string
  careersSlug: string
  website: string
  headquarters: string
  supportEmail: string
  /** `'Starter' | 'Growth' | 'Enterprise'` — the API's `CompanyPlan` enum members
   * *are* these literals (no SCREAMING_SNAKE translation needed), unlike `staffRole`
   * below. See `api/prisma/schema.prisma`'s comment on why the two enums differ. */
  plan: CompanyPlan
  adminName: string
  adminEmail: string
  password: string
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export type AuthContextValue = {
  status: AuthStatus
  user: SessionUser | null
  login: (email: string, password: string) => Promise<SessionUser>
  registerCandidate: (input: RegisterCandidateInput) => Promise<SessionUser>
  registerEmployer: (input: RegisterEmployerInput) => Promise<SessionUser>
  /** Finalizes a Settings → Team invite — the invitee's first-ever sign-in,
   * same "ends in an immediate session" shape as the two register calls
   * above. `token` is the raw value from the emailed `/accept-invite?token=`
   * link. */
  acceptInvite: (token: string, password: string) => Promise<SessionUser>
  /** Always resolves, whether or not the email belongs to an account — the
   * API reports success either way so this can't be used to test which
   * addresses are registered. */
  forgotPassword: (email: string) => Promise<void>
  /** Same "ends in an immediate session" shape as `acceptInvite`. `token` is
   * the raw value from the emailed `/reset-password?token=` link. */
  resetPassword: (token: string, password: string) => Promise<SessionUser>
  /** Confirms an email address from the `/verify-email?token=` link. Works
   * signed out — the token is the proof — and returns a fresh session, so a
   * tab still holding `emailVerified: false` is replaced rather than left
   * stale. */
  verifyEmail: (token: string) => Promise<SessionUser>
  /** Signed-in only, and a no-op server-side once the address is confirmed.
   * Resolves either way; it never says whether anything was sent. */
  resendVerification: () => Promise<void>
  /** Signed-in only. Signs out every other device; this session stays. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/** Maps a signed-in user's `type` to the surface they land on. */
export function homeForUser(user: Pick<SessionUser, 'type'>): string {
  if (user.type === 'CANDIDATE') return '/portal'
  if (user.type === 'PLATFORM_OPERATOR') return '/platform'
  return '/admin'
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
