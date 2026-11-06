import { NavLink } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { LogoMark } from '@/components/logo-mark'
import { platformNav } from './platform-nav'
import { useAuth } from '@/lib/auth-context'

/** First letters of the first two words — "Aung Htet Nay" reads as AH. */
function initials(name: string | undefined): string {
  if (!name) return 'PA'
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

type PlatformSidebarProps = {
  /** Desktop rail mode: icons only, labels hidden. */
  collapsed?: boolean
  /** Called after a nav click — used to close the mobile drawer. */
  onNavigate?: () => void
}

/**
 * Same structure as `AdminSidebar` (brand, grouped nav, account footer),
 * reading `platformNav` instead — the operator surface should read as the
 * same product, not a different tool bolted on. No company switcher here:
 * unlike `AdminSidebar`, Platform Admin isn't scoped to one company, it's
 * the view *of* every company.
 */
export function PlatformSidebar({ collapsed, onNavigate }: PlatformSidebarProps) {
  const { user } = useAuth()
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand */}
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

      <ScrollArea className="flex-1">
        <nav className={cn('flex flex-col gap-5 p-3', collapsed && 'px-2')}>
          {platformNav.map((group) => (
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

      {/* The signed-in operator. This was hardcoded to "Platform Ops" and
          "Signed out" while auth was still being built, and stayed that way
          after it landed — so the one place on the screen that says who you
          are told every operator they were signed out while they were using
          the product. */}
      <div
        className={cn(
          'flex items-center gap-2.5 border-t border-sidebar-border p-3',
          collapsed && 'justify-center',
        )}
      >
        <Avatar className="size-7">
          <AvatarFallback className="text-[11px]">{initials(user?.name)}</AvatarFallback>
        </Avatar>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{user?.name ?? 'Platform Ops'}</p>
            {/* The address, not a status word: whether they are signed in is
                already answered by the fact that they are looking at this. */}
            <p className="truncate text-[11px] text-muted-foreground">{user?.email ?? ''}</p>
          </div>
        )}
      </div>
    </div>
  )
}
