import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import { cn } from '@/lib/utils'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SIDEBAR_WIDTH, SIDEBAR_WIDTH_COLLAPSED } from './admin-sidebar'
import { PlatformHeader } from './platform-header'
import { PlatformSidebar } from './platform-sidebar'

/**
 * Shell for the platform-operator surface (`/platform`) — the tier above a
 * single company's `/admin` portal, for whoever runs Career Hub itself, not
 * a hiring team. Structurally the same shell as `AdminLayout` (collapsible
 * desktop rail, mobile `Sheet` drawer, sticky header, scrolling content) on
 * request — the two admin-shaped surfaces should read as one product, not a
 * lighter side-tool bolted on. Reuses `AdminSidebar`'s width constants so the
 * rail doesn't jump size when someone moves between the two.
 */
export function PlatformLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className="flex min-h-svh bg-muted/40">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-svh shrink-0 border-r transition-[width] duration-200 lg:block',
          collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH,
        )}
      >
        <PlatformSidebar collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Career Hub platform admin sections</SheetDescription>
          </SheetHeader>
          <PlatformSidebar onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <PlatformHeader
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onToggleCollapse={() => setCollapsed((value) => !value)}
        />
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
