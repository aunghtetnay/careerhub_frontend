import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Ban } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useCompanies, useCompany } from '@/features/admin/companies/api'
import { useAuth } from '@/lib/auth-context'
import { isWriteOnlyRoute, usePermissions } from '@/lib/permissions'
import { navItemFor } from './admin-nav'
import type { AdminOutletContext } from './admin-outlet-context'
import { CompanyStatusBanner } from '@/features/admin/settings/components/company-status-banner'
import { usePlatformAccess } from '@/features/admin/membership/api'
import { AdminHeader } from './admin-header'
import {
  AdminSidebar,
  SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_COLLAPSED,
} from './admin-sidebar'

/**
 * Shell for every /admin route: fixed sidebar, sticky header, scrolling content.
 *
 * The sidebar has two independent modes — a Sheet drawer below `lg`, and a
 * collapsible icon rail at `lg` and up. Both render the same <AdminSidebar/>.
 *
 * Also owns "current company" — see `admin-outlet-context.ts`. Seeded from
 * `location.state.companyId` when Platform Admin's "View as this company"
 * hands one off (the same `navigate(..., { state })` trick the candidate
 * grid's "Schedule interview" action already uses), else the signed-in
 * session's own `companyId` (a `STAFF` user's real company). A
 * `PLATFORM_OPERATOR` landing here directly rather than via "View as" starts
 * with no companyId at all (their session has none of its own) — `effectiveCompanyId`
 * derives a fallback from the real companies list the moment it loads
 * (that list can't be read synchronously the way the old two-company mock
 * array could), without needing an effect: the underlying `companyId` state
 * stays empty until the operator actually picks one via the switcher, so
 * there's nothing to keep synchronized, just a value to fall back to.
 */
export function AdminLayout() {
  const location = useLocation()
  const { user } = useAuth()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [companyId, setCompanyId] = useState(
    () =>
      (location.state as { companyId?: string } | null)?.companyId ??
      user?.companyId ??
      '',
  )

  const needsFallback = companyId === '' && user?.type === 'PLATFORM_OPERATOR'
  const { data: operatorCompanies } = useCompanies(needsFallback)
  const effectiveCompanyId = companyId || (operatorCompanies?.[0]?.id ?? '')

  const outletContext: AdminOutletContext = { companyId: effectiveCompanyId, setCompanyId }

  // A role that can't see a module (hidden in the sidebar) or can't write
  // (a `/new` or `/edit` route) is bounced to the dashboard if it gets there
  // by URL. UX only — the API refuses the writes regardless.
  const { canSeeNav, canWriteHiring } = usePermissions()
  const section = navItemFor(location.pathname)
  const allowed =
    (!section || canSeeNav(section.roles)) &&
    (canWriteHiring || !isWriteOnlyRoute(location.pathname))

  // Membership gate for direct URL visits. Same shape as the role check
  // above and with the same standing: the API refuses these modules
  // outright, so this only decides which screen someone lands on, not
  // whether they can read anything.
  //
  // Held until the membership has loaded — bouncing on `undefined` would
  // throw an active member out to Settings on every hard refresh.
  const { hasAccess, isLoading: membershipLoading } = usePlatformAccess()
  // Suspension is now enforced server-side, so without this every module
  // would render its own failed request and the person would be left
  // guessing from six identical error states. Operators are exempt for the
  // same reason the guard exempts them: they are looking at the tenant.
  const { data: currentCompany } = useCompany(effectiveCompanyId)
  const suspended = user?.type === 'STAFF' && currentCompany?.status === 'Suspended'
  const needsMembership = section?.requiresMembership ?? false
  const membershipBlocks = !membershipLoading && needsMembership && !hasAccess
  // Settings is where the membership gate sends people, so a role that
  // cannot see Settings has nowhere to be sent. Redirecting anyway would
  // bounce between a gated dashboard and a forbidden Settings forever.
  // Only reachable if a non-member company somehow has non-admin staff,
  // which inviting them currently requires a membership to do — but an
  // unreachable redirect loop is still a redirect loop.
  const canReachMembership = canSeeNav(navItemFor('/admin/settings')?.roles)

  return (
    <div className="flex min-h-svh bg-muted/40">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-svh shrink-0 border-r transition-[width] duration-200 lg:block',
          collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH,
        )}
      >
        <AdminSidebar
          collapsed={collapsed}
          companyId={effectiveCompanyId}
          onCompanyChange={setCompanyId}
        />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Career Hub admin sections</SheetDescription>
          </SheetHeader>
          <AdminSidebar
            companyId={effectiveCompanyId}
            onCompanyChange={setCompanyId}
            onNavigate={() => setMobileNavOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onToggleCollapse={() => setCollapsed((value) => !value)}
        />
        {/* Renders nothing once the company is Active, so it needs no
            condition here. */}
        <CompanyStatusBanner companyId={effectiveCompanyId} />
        <main className="flex-1 p-4 sm:p-6">
          {/* Checked before the membership gate: a suspended company that
              also happens to have lapsed must be told it is suspended, not
              invited to renew something that is not the problem. No
              redirect — there is no screen on this side that fixes it. */}
          {suspended ? (
            <div className="mx-auto max-w-md py-16 text-center">
              <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-950">
                <Ban aria-hidden className="size-5 text-red-700 dark:text-red-400" />
              </span>
              <h2 className="pt-4 text-[15px] font-semibold">This account is suspended</h2>
              <p className="pt-2 text-[13px] text-muted-foreground">
                Career Hub has suspended {currentCompany?.companyName ?? 'this company'}. Your
                jobs are off the public board and your team cannot use the recruiting modules
                until it is reinstated. Nothing has been deleted.
              </p>
              <p className="pt-3 text-[13px] text-muted-foreground">
                Contact Career Hub support to have it reviewed.
              </p>
            </div>
          ) : membershipBlocks && canReachMembership ? (
            <Navigate to="/admin/settings?section=membership" replace />
          ) : membershipBlocks ? (
            <p className="text-[13px] text-muted-foreground">
              This workspace does not have an active Career Hub membership. Ask an admin on
              your team to set one up.
            </p>
          ) : allowed ? (
            <Outlet context={outletContext} />
          ) : (
            <Navigate to="/admin" replace />
          )}
        </main>
      </div>
    </div>
  )
}
