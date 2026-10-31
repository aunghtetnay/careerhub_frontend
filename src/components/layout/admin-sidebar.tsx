import { Link, NavLink } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LogoMark } from '@/components/logo-mark'
import { useCompanies, useCompany } from '@/features/admin/companies/api'
import { useAuth } from '@/lib/auth-context'
import { usePermissions } from '@/lib/permissions'
import { visibleNav } from './admin-nav'
import { usePlatformAccess } from '@/features/admin/membership/api'

type AdminSidebarProps = {
  /** Desktop rail mode: icons only, labels hidden. */
  collapsed?: boolean
  /** Called after a nav click — used to close the mobile drawer. */
  onNavigate?: () => void
  companyId: string
  onCompanyChange: (id: string) => void
}

export function AdminSidebar({
  collapsed,
  onNavigate,
  companyId,
  onCompanyChange,
}: AdminSidebarProps) {
  const { user } = useAuth()
  const { canSeeNav } = usePermissions()
  // Hides the modules a company without a live membership cannot use.
  // The API refuses them regardless; this is so the sidebar does not
  // advertise doors that are locked.
  const { hasAccess: hasMembership } = usePlatformAccess()
  // A `PLATFORM_OPERATOR` can switch which company /admin shows — a `STAFF`
  // session only ever has the one the backend already scopes every request
  // to (it ignores any other `companyId` the FE might send regardless), so
  // that case gets a static label instead of a dropdown that would silently
  // do nothing.
  const isOperator = user?.type === 'PLATFORM_OPERATOR'
  const { data: companies = [] } = useCompanies(isOperator)
  const { data: currentCompany } = useCompany(isOperator ? '' : companyId)
  const currentCompanyName = isOperator
    ? companies.find((company) => company.id === companyId)?.companyName
    : currentCompany?.companyName

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand — same `LogoMark` the public/seeker headers and
          `PlatformSidebar` use, not the old `Sparkles` mark this sidebar
          alone still had. */}
      <div
        className={cn(
          'flex h-14 items-center gap-2 border-b border-sidebar-border px-4',
          collapsed && 'justify-center px-0',
        )}
      >
        <LogoMark className="size-6 shrink-0" />
        {!collapsed && (
          <span className="truncate text-[13px] font-semibold tracking-tight">
            Career Hub
          </span>
        )}
      </div>

      {/* An operator arrives here from Platform Admin's "View as this
          company" and had no way back — the admin sidebar has no link to
          /platform, so the only exits were the browser's back button or
          typing the URL. */}
      {isOperator && (
        <div className={cn('border-b border-sidebar-border p-3', collapsed && 'px-2')}>
          <Link
            to="/platform/companies"
            title={collapsed ? 'Back to Platform Admin' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground',
              collapsed && 'justify-center px-0',
            )}
          >
            <ArrowLeft aria-hidden className="size-4 shrink-0" />
            {!collapsed && <span className="truncate">Back to Platform Admin</span>}
          </Link>
        </div>
      )}

      <ScrollArea className="flex-1">
        <nav className={cn('flex flex-col gap-5 p-3', collapsed && 'px-2')}>
          {visibleNav(canSeeNav, hasMembership).map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              {!collapsed && (
                <p className="px-2 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.url}
                  to={item.url}
                  end={item.exact}
                  onClick={onNavigate}
                  title={collapsed ? item.title : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors',
                      'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                      'focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none',
                      isActive &&
                        'bg-sidebar-accent text-sidebar-accent-foreground',
                      collapsed && 'justify-center px-0',
                    )
                  }
                >
                  <item.icon className="size-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.title}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Company switcher — only a `PLATFORM_OPERATOR` actually has more than
          one company to switch between; a `STAFF` session gets a static
          label naming its own, non-interactive. */}
      <div className={cn('border-t border-sidebar-border p-3', collapsed && 'px-2')}>
        {collapsed ? (
          <span
            title={currentCompanyName}
            className="flex size-7 items-center justify-center rounded-md bg-sidebar-accent text-[11px] font-semibold"
          >
            {currentCompanyName?.[0]}
          </span>
        ) : isOperator ? (
          <Select value={companyId} onValueChange={onCompanyChange}>
            <SelectTrigger size="sm" className="w-full text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {companies.map((company) => (
                <SelectItem key={company.id} value={company.id} className="text-[13px]">
                  {company.companyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="truncate px-2 py-1.5 text-[13px] font-medium text-sidebar-foreground">
            {currentCompanyName ?? '…'}
          </p>
        )}
      </div>
    </div>
  )
}

/** Shared so the layout and the mobile drawer agree on the rail width. */
export const SIDEBAR_WIDTH = 'w-60'
export const SIDEBAR_WIDTH_COLLAPSED = 'w-16'
