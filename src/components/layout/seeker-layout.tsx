import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { LogoMark } from '@/components/logo-mark'
import { useAuth } from '@/lib/auth-context'
import { NotificationBell } from '@/features/seeker/notifications/notification-bell'
import { VerifyEmailBanner } from '@/features/seeker/components/verify-email-banner'
import { AccountMenu } from './account-menu'

const seekerNav = [
  { title: 'Overview', url: '/portal', end: true },
  { title: 'Jobs', url: '/portal/jobs' },
  { title: 'Applications', url: '/portal/applications' },
  // Their own screens, not tabs of Applications: stacking a second tab row
  // above the stage filter put "Interview" and "Offer" on screen twice,
  // meaning two different things.
  { title: 'Interviews', url: '/portal/interviews' },
  { title: 'Offers', url: '/portal/offers' },
]

/**
 * Job Seeker shell — a top nav rather than a sidebar, since candidates have few
 * screens. Deferred behind the admin portal; deliberately minimal for now.
 */
export function SeekerLayout() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-6 px-4 sm:px-6">
          <Link to="/portal" className="flex items-center gap-2">
            <LogoMark className="size-7" />
            <span className="text-sm font-semibold tracking-tight">
              Career Hub
            </span>
          </Link>

          <nav className="flex min-w-0 items-center gap-1 overflow-x-auto">
            {seekerNav.map((link) => (
              <NavLink
                key={link.url}
                to={link.url}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
                    isActive && 'bg-accent text-accent-foreground',
                  )
                }
              >
                {link.title}
              </NavLink>
            ))}
          </nav>

          <NotificationBell />

          {user && <AccountMenu user={user} onSignOut={() => void handleLogout()} showName={false} />}
        </div>
      </header>

      {/* Renders nothing once the address is confirmed, so it sits here
          unconditionally rather than being threaded through every page. */}
      <VerifyEmailBanner />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
