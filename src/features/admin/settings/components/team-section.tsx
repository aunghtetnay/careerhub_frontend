import { useState } from 'react'
import { MoreHorizontal, UserPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PersonAvatar, StatusBadge, type StatusTone } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { daysBetween, parseLocal } from '@/lib/utils'
import { InviteMemberSheet } from './invite-member-sheet'
import { PlanUsageNote } from './plan-usage'
import { useCompany } from '@/features/admin/companies/api'
import {
  ROLE_PERMISSIONS,
  TEAM_ROLES,
  useDeactivateTeamMember,
  useResendInvite,
  useTeamMembers,
  useUpdateTeamMemberRole,
  type MemberStatus,
  type TeamRole,
} from '../team-api'

const STATUS_TONE: Record<MemberStatus, StatusTone> = {
  Active: 'success',
  Invited: 'warning',
  Deactivated: 'neutral',
}

/** `lastLoginAt` is a raw timestamp from the API, null when never logged in
 * — this is the one place it's formatted into the loose relative labels the
 * mock used to hardcode (`'Today'`, `'3 days ago'`, …). */
function formatLastActive(lastLoginAt: string | null): string {
  if (!lastLoginAt) return 'Never'
  const days = daysBetween(parseLocal(lastLoginAt), new Date())
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 14) return 'Last week'
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`
  return `${Math.floor(days / 30)} month${Math.floor(days / 30) === 1 ? '' : 's'} ago`
}

/**
 * Deliberately not a `DataTable` — there is no sorting, filtering, or paging to
 * do over a handful of teammates, and the grid chrome would dwarf the content.
 */
export function TeamSection() {
  const { companyId } = useCurrentCompany()
  const [inviteOpen, setInviteOpen] = useState(false)
  const { data: members = [], isLoading, isError } = useTeamMembers(companyId)
  const updateRole = useUpdateTeamMemberRole()
  const deactivateMember = useDeactivateTeamMember()
  const resendInvite = useResendInvite()

  // The seat quota comes from the API rather than being recomputed from
  // `members` here: the server counts unaccepted invitations and excludes
  // deactivated accounts, and a second implementation of that rule would
  // drift from the one that actually refuses the invite.
  const { data: company } = useCompany(companyId)
  const seats = company?.usage.seats
  const seatsFull = seats?.limit != null && seats.used >= seats.limit

  return (
    <SectionCard
      title="Team and roles"
      description={
        <>
          {members.length} people can sign in to this workspace.{' '}
          <PlanUsageNote usage={seats} noun="seat" plan={company?.plan ?? ''} />
        </>
      }
      contentClassName="p-0"
      action={
        <Button
          size="sm"
          className="text-[13px]"
          disabled={seatsFull}
          title={
            seatsFull
              ? `The ${company?.plan} plan includes ${seats?.limit} seats. Deactivate someone, or upgrade.`
              : undefined
          }
          onClick={() => setInviteOpen(true)}
        >
          <UserPlus />
          Invite member
        </Button>
      }
      footer={
        <dl className="mr-auto grid w-full gap-1.5 sm:grid-cols-2">
          {TEAM_ROLES.map((role) => (
            <div key={role} className="flex gap-1.5 text-[11px]">
              <dt className="shrink-0 font-medium">{role}</dt>
              <dd className="text-muted-foreground">
                {ROLE_PERMISSIONS[role]}
              </dd>
            </div>
          ))}
        </dl>
      }
    >
      {isLoading ? (
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="p-4 text-[13px] text-destructive">
          Couldn't load the team roster. Try reloading the page.
        </p>
      ) : (
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4">Member</TableHead>
              <TableHead className="px-3">Role</TableHead>
              <TableHead className="px-3">Status</TableHead>
              <TableHead className="px-3">Last active</TableHead>
              <TableHead className="w-12 px-3" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="h-14 px-4">
                  <div className="flex items-center gap-2.5">
                    <PersonAvatar name={member.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {member.name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {member.email}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="px-3">
                  <Select
                    value={member.staffRole}
                    onValueChange={(value) => updateRole.mutate(member.id, value as TeamRole)}
                    disabled={member.status === 'Deactivated'}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-40 text-[13px]"
                      aria-label={`Role for ${member.name}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TEAM_ROLES.map((role) => (
                        <SelectItem
                          key={role}
                          value={role}
                          className="text-[13px]"
                        >
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>

                <TableCell className="px-3">
                  <StatusBadge
                    label={member.status}
                    tone={STATUS_TONE[member.status]}
                  />
                </TableCell>

                <TableCell className="px-3 text-muted-foreground">
                  {formatLastActive(member.lastLoginAt)}
                </TableCell>

                <TableCell className="px-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${member.name}`}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      {/* TODO(api): no extended profile fields exist to edit. */}
                      <DropdownMenuItem className="text-[13px]" disabled>
                        Edit profile
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-[13px]"
                        disabled={member.status !== 'Invited'}
                        onSelect={() => resendInvite.mutate(member.id)}
                      >
                        Resend invite
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        className="text-[13px]"
                        disabled={member.status === 'Deactivated'}
                        onSelect={() => deactivateMember.mutate(member.id)}
                      >
                        Deactivate
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <InviteMemberSheet open={inviteOpen} onOpenChange={setInviteOpen} />
    </SectionCard>
  )
}
