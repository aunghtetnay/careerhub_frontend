import { Link } from 'react-router-dom'
import {
  Bookmark,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Settings,
  SlidersHorizontal,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PersonAvatar } from '@/components/data-table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { homeForUser, type SessionUser } from '@/lib/auth-context'
import { useMyProfile, type Profile } from '@/features/seeker/data/api'
import {
  preferenceCount,
  useMyPreferences,
  type JobPreferences,
} from '@/features/seeker/data/preferences'

/** What "complete" means for a candidate: the things a recruiter reads off
 * an application (photo included), plus job preferences (which drive
 * matching). */
function completeness(profile: Profile | undefined, prefs: JobPreferences | undefined) {
  const checks = [
    !!profile?.headline,
    !!profile?.phone,
    !!profile?.location,
    // Work authorisation is no longer asked for, so counting it here would
    // cap every candidate below 100% with nothing they could do about it.
    !!profile?.skills.length,
    !!profile?.resumeFileName,
    !!profile?.avatarUrl,
    !!prefs && preferenceCount(prefs) > 0,
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}

function MenuLink({
  to,
  icon: Icon,
  label,
  hint,
}: {
  to: string
  icon: LucideIcon
  label: string
  hint?: string
}) {
  return (
    <DropdownMenuItem asChild className="items-start gap-2.5 py-2">
      <Link to={to}>
        <Icon className="mt-0.5" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[13px] font-medium">{label}</span>
          {hint && <span className="truncate text-[11px] text-muted-foreground">{hint}</span>}
        </span>
      </Link>
    </DropdownMenuItem>
  )
}

function portalLabel(user: Pick<SessionUser, 'type'>): string {
  if (user.type === 'PLATFORM_OPERATOR') return 'Platform admin'
  return 'Admin dashboard'
}

/**
 * The signed-in account menu, shared by the public site's header and the
 * seeker portal's. A candidate gets their whole self-service surface here —
 * profile, résumé, job preferences, saved jobs, settings — with a
 * profile-strength meter up top, since a fuller profile is what gets them
 * better matches and callbacks. Staff and operators get a way back to their
 * own dashboard instead.
 */
export function AccountMenu({
  user,
  onSignOut,
  showName = true,
}: {
  user: SessionUser
  onSignOut: () => void
  /** The seeker portal header is tighter; it shows the avatar alone. */
  showName?: boolean
}) {
  const isCandidate = user.type === 'CANDIDATE'
  const { data: profile } = useMyProfile(isCandidate)
  const { data: prefs } = useMyPreferences(isCandidate)
  const percent = completeness(profile, prefs)
  const prefCount = prefs ? preferenceCount(prefs) : 0

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn('gap-1.5 px-1.5', showName && 'sm:pr-2')}
          aria-label="Account menu"
        >
          <PersonAvatar name={user.name} imageUrl={profile?.avatarUrl} className="size-7 text-[11px]" />
          {showName && (
            <span className="hidden max-w-32 truncate text-[13px] font-medium sm:inline">
              {user.name}
            </span>
          )}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72 p-0">
        <DropdownMenuLabel className="flex items-center gap-3 p-3 font-normal">
          <PersonAvatar name={user.name} imageUrl={profile?.avatarUrl} className="size-10 text-[13px]" />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-foreground">
              {user.name}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
          </span>
        </DropdownMenuLabel>

        {isCandidate && (
          <div className="px-3 pb-3">
            <div className="flex items-center justify-between pb-1.5 text-[11px]">
              <span className="font-medium text-muted-foreground">Profile strength</span>
              <span className="font-semibold tabular-nums">{percent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Profile strength"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  percent === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-violet-500 to-sky-500',
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
            {percent < 100 && (
              <p className="pt-1.5 text-[11px] text-muted-foreground">
                A complete profile gets better matches and more callbacks.
              </p>
            )}
          </div>
        )}

        <DropdownMenuSeparator className="my-0" />

        <div className="p-1">
          {isCandidate ? (
            <>
              <DropdownMenuGroup>
                <MenuLink
                  to="/portal/profile"
                  icon={UserRound}
                  label="My profile"
                  hint="Photo, contact details, headline, links"
                />
                {/* No separate Résumé entry: it lives on the profile page
                    this menu already links to, one line above. */}
                <MenuLink
                  to="/portal/profile#preferences"
                  icon={SlidersHorizontal}
                  label="Job preferences"
                  hint={
                    prefCount > 0
                      ? `${prefCount} preference${prefCount === 1 ? '' : 's'} set`
                      : 'Get jobs matched to you'
                  }
                />
                {/* `?tab=saved`, not the bare board: "Saved jobs" that lands
                    on Recommended is the wrong place by its own name. */}
                <MenuLink to="/portal/jobs?tab=saved" icon={Bookmark} label="Saved jobs" />
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <MenuLink
                to="/portal/settings"
                icon={Settings}
                label="Settings"
                hint="Notifications and password"
              />
            </>
          ) : (
            <MenuLink to={homeForUser(user)} icon={LayoutDashboard} label={portalLabel(user)} />
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2.5 py-2 text-[13px]" onSelect={onSignOut}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
