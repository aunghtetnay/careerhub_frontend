import { useAuth, type SessionUser, type StaffRole } from './auth-context'

/**
 * Who may change hiring data — mirrors `api/src/auth/staff-permissions.ts`'s
 * `HIRING_WRITE_ROLES`. **This file is UX only**: it hides buttons a role
 * can't use and routes it has no business on. The API's `StaffRoleGuard` is
 * what actually enforces the rule; never rely on this for security.
 */
export const HIRING_WRITE_ROLES: readonly StaffRole[] = ['ADMIN', 'RECRUITER', 'HIRING_MANAGER']

export type Permissions = {
  /** Create/edit jobs, candidates, interviews, offers, hires. */
  canWriteHiring: boolean
  /** Settings-level changes: team, company profile, pipeline stages. */
  isAdmin: boolean
  /** Whether a nav item restricted to `roles` is visible. Unrestricted
   * items (`roles` omitted) are visible to every staff role. */
  canSeeNav: (roles?: readonly StaffRole[]) => boolean
}

export function permissionsFor(user: SessionUser | null): Permissions {
  // A platform operator in `/admin` is "viewing as" a company: read
  // everything, write nothing (the API's `@RequireType('STAFF')` already
  // refuses their writes).
  const isOperator = user?.type === 'PLATFORM_OPERATOR'
  const role = user?.type === 'STAFF' ? user.staffRole : null

  return {
    canWriteHiring: !!role && HIRING_WRITE_ROLES.includes(role),
    isAdmin: role === 'ADMIN',
    canSeeNav: (roles) => !roles || isOperator || (!!role && roles.includes(role)),
  }
}

export function usePermissions(): Permissions {
  const { user } = useAuth()
  return permissionsFor(user)
}

/** `/admin/...` routes that only exist to create or edit something — off
 * limits to a read-only role even when the section itself is visible. */
const WRITE_ONLY_ROUTES = [/^\/admin\/[^/]+\/new$/, /^\/admin\/jobs\/[^/]+\/edit$/]

export function isWriteOnlyRoute(pathname: string): boolean {
  return WRITE_ONLY_ROUTES.some((pattern) => pattern.test(pathname))
}
