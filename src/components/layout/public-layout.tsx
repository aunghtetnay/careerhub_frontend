import { Link, NavLink, Outlet } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { LogoMark } from '@/components/logo-mark'
import { AccountMenu } from './account-menu'
import { homeForUser, useAuth, type SessionUser } from '@/lib/auth-context'

const navLinks = [
  { title: 'Browse jobs', url: '/jobs', employerOnly: false },
  // Employer-facing marketing (pricing, demo request) — noise to a signed-in
  // candidate, so it drops out of their nav. The route itself stays public.
  { title: 'For employers', url: '/employers', employerOnly: true },
]

/** Label for the "go to your account" button — same `type` → surface mapping
 * `homeForUser` already encodes, just with copy instead of a route. */
function portalLabel(user: Pick<SessionUser, 'type'>): string {
  if (user.type === 'CANDIDATE') return 'My portal'
  if (user.type === 'PLATFORM_OPERATOR') return 'Platform admin'
  return 'Admin dashboard'
}

/** Marketing shell: top nav with Login / Sign up (or the signed-in account
 * menu once a session exists), then the page, then a footer. */
export function PublicLayout() {
  const { status, user, logout } = useAuth()
  const isCandidate = status === 'authenticated' && user?.type === 'CANDIDATE'
  const visibleLinks = navLinks.filter((link) => !(isCandidate && link.employerOnly))

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          {/* Signed in, the logo goes to *your* home — the portal for a
              candidate, the dashboard for staff. It used to always go to the
              public landing page, so the same click meant different things
              depending on which layout you happened to be under: from
              /portal it went to the portal, from /jobs/:id it dumped a
              signed-in candidate back onto the visitor board. */}
          <Link
            to={status === 'authenticated' && user ? homeForUser(user) : '/'}
            className="flex items-center gap-2"
          >
            <LogoMark className="size-7" />
            <span className="text-sm font-semibold tracking-tight">
              Career Hub
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            {visibleLinks.map((link) => (
              <NavLink
                key={link.url}
                to={link.url}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground',
                    isActive && 'text-foreground',
                  )
                }
              >
                {link.title}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {status === 'authenticated' && user ? (
              <>
                <Button asChild size="sm" className="text-[13px]">
                  <Link to={homeForUser(user)}>{portalLabel(user)}</Link>
                </Button>
                <AccountMenu user={user} onSignOut={() => void logout()} />
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="text-[13px]">
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild size="sm" className="text-[13px]">
                  <Link to="/signup">Sign up</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-[13px] text-muted-foreground sm:px-6">
          <p>© {new Date().getFullYear()} Career Hub</p>
          <p>
            Staff sign-in lands on the{' '}
            <Link to="/admin" className="underline underline-offset-4">
              admin portal
            </Link>
            .
          </p>
          <p>
            Platform team?{' '}
            <Link to="/platform" className="underline underline-offset-4">
              Platform admin
            </Link>
            .
          </p>
        </div>
      </footer>
    </div>
  )
}
