import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'

export const TEAM_ROLES = [
  'Admin',
  'Recruiter',
  'Hiring manager',
  'Interviewer',
] as const
export type TeamRole = (typeof TEAM_ROLES)[number]

/** One line each — this is the permissions legend under the member list.
 * Kept in step with what's actually enforced (`api/src/auth/
 * staff-permissions.ts`, `web/src/lib/permissions.ts`), not aspirational. */
export const ROLE_PERMISSIONS: Record<TeamRole, string> = {
  Admin: 'Everything, including company profile, team, and pipeline-stage settings.',
  Recruiter: 'Creates and edits jobs, candidates, interviews, offers, and onboarding. Settings are view-only.',
  'Hiring manager': 'Creates and edits jobs, candidates, interviews, offers, and onboarding. Settings are view-only.',
  Interviewer: 'View-only: Dashboard, Jobs, Candidates, and Interviews. Can’t create or change anything.',
}

export const MEMBER_STATUSES = ['Active', 'Invited', 'Deactivated'] as const
export type MemberStatus = (typeof MEMBER_STATUSES)[number]

export type TeamMember = {
  id: string
  companyId: string
  name: string
  email: string
  staffRole: TeamRole
  status: MemberStatus
  /** Null means never logged in (an invited member who hasn't accepted yet).
   * A raw timestamp, not a pre-formatted label — same "real API sends a
   * timestamp, the FE formats it" convention every date field in this app
   * already follows; `team-section.tsx` formats this one locally. */
  lastLoginAt: string | null
}

export type NewTeamMemberInput = {
  name: string
  email: string
  staffRole: TeamRole
}

// The API's `StaffRole` enum is SCREAMING_SNAKE on the wire — this is the one
// enum that's needed translation since M2 (a space in "Hiring manager" rules
// out a direct Prisma identifier), flagged as a real gap in every doc since
// the auth pass and finally closed here, now that something actually
// displays a staff member's role.
const staffRoleMap = createEnumMap<string, TeamRole>([
  ['ADMIN', 'Admin'],
  ['RECRUITER', 'Recruiter'],
  ['HIRING_MANAGER', 'Hiring manager'],
  ['INTERVIEWER', 'Interviewer'],
])

// `AccountStatus` needs no translation — its members are zero-translation
// direct literals since the M2 fix, same as `JobStatus`.
type WireTeamMember = Omit<TeamMember, 'staffRole'> & { staffRole: string }

function fromWire(member: WireTeamMember): TeamMember {
  return { ...member, staffRole: staffRoleMap.toFe(member.staffRole) }
}

function toWireInput(input: NewTeamMemberInput) {
  return { ...input, staffRole: staffRoleMap.toWire(input.staffRole) }
}

const teamMembersKey = (companyId: string) => ['team-members', companyId] as const

async function fetchTeamMembers(companyId: string): Promise<TeamMember[]> {
  const wireMembers = await apiFetch<WireTeamMember[]>(`/users?companyId=${companyId}`)
  return wireMembers.map(fromWire)
}

export function useTeamMembers(companyId: string) {
  return useQuery({
    queryKey: teamMembersKey(companyId),
    queryFn: () => fetchTeamMembers(companyId),
    // Same reasoning as every other resource hook — an unresolved `companyId`
    // would otherwise fire a request the API always rejects for a
    // `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

export function useInviteTeamMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewTeamMemberInput) =>
      apiFetch<WireTeamMember>('/users', {
        method: 'POST',
        body: JSON.stringify(toWireInput(input)),
      }).then(fromWire),
    onSuccess: (member) => {
      queryClient.invalidateQueries({ queryKey: teamMembersKey(member.companyId) })
    },
  })
}

type TeamMemberPatch = { staffRole?: TeamRole; status?: MemberStatus }

function useUpdateTeamMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TeamMemberPatch }) =>
      apiFetch<WireTeamMember>(`/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          patch.staffRole ? { ...patch, staffRole: staffRoleMap.toWire(patch.staffRole) } : patch,
        ),
      }).then(fromWire),
    onSuccess: (member) => {
      queryClient.invalidateQueries({ queryKey: teamMembersKey(member.companyId) })
    },
  })
}

/** Thin wrapper over the generic update, same shape as every other module's
 * one-field action wrappers. */
export function useUpdateTeamMemberRole() {
  const update = useUpdateTeamMember()
  return {
    ...update,
    mutate: (id: string, staffRole: TeamRole) => update.mutate({ id, patch: { staffRole } }),
  }
}

/** Thin wrapper over the generic update for "Deactivate" — real enforcement:
 * the backend's `AuthService.login` rejects a `Deactivated` account outright,
 * and deactivating also bumps `tokenVersion` server-side, ending any session
 * already signed in. No FE-side guard against deactivating the account
 * that's currently signed in — not asked for, and the backend doesn't
 * prevent it either. */
export function useDeactivateTeamMember() {
  const update = useUpdateTeamMember()
  return {
    ...update,
    mutate: (id: string) => update.mutate({ id, patch: { status: 'Deactivated' } }),
  }
}

/** Rotates the invite's token and re-sends the email — the old link stops
 * working the moment this succeeds. Only meaningful for a member still
 * `Invited`; the backend rejects it otherwise (see `UsersService.resendInvite`). */
export function useResendInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<WireTeamMember>(`/users/${id}/resend-invite`, { method: 'POST' }).then(fromWire),
    onSuccess: (member) => {
      queryClient.invalidateQueries({ queryKey: teamMembersKey(member.companyId) })
    },
  })
}
