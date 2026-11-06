import { Fragment, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, LogOut, Menu, PanelLeft, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/lib/auth-context'
import { getPlatformBreadcrumb } from './platform-nav'

type PlatformHeaderProps = {
  onOpenMobileNav: () => void
  onToggleCollapse: () => void
}

/** Same structure as `AdminHeader` (mobile toggle, collapse toggle,
 * breadcrumb, search) — no notifications/"New" button, since there's no
 * create-company flow in this pass. */
export function PlatformHeader({
  onOpenMobileNav,
  onToggleCollapse,
}: PlatformHeaderProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { logout } = useAuth()
  const crumbs = getPlatformBreadcrumb(pathname)
  const [search, setSearch] = useState('')

  /**
   * The box was rendered with no state and no handler, so typing in it did
   * nothing at all — the one control on the header that looked like a
   * feature and was not. It searches the only thing this surface has to
   * search: companies, by name or careers URL, which is exactly what the
   * Companies screen's own box already does. Submitting hands the term to
   * that screen rather than inventing a second result list.
   */
  function submitSearch(event: React.FormEvent) {
    event.preventDefault()
    const term = search.trim()
    navigate(term ? `/platform/companies?q=${encodeURIComponent(term)}` : '/platform/companies')
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      <Button
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="hidden lg:inline-flex"
        onClick={onToggleCollapse}
        aria-label="Toggle sidebar"
      >
        <PanelLeft />
      </Button>

      <Separator orientation="vertical" className="mr-1 hidden h-5 sm:block" />

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb}>
            {index > 0 && (
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span
              className={
                index === crumbs.length - 1
                  ? 'truncate text-[13px] font-medium'
                  : 'hidden truncate text-[13px] text-muted-foreground sm:inline'
              }
              aria-current={index === crumbs.length - 1 ? 'page' : undefined}
            >
              {crumb}
            </span>
          </Fragment>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <form onSubmit={submitSearch} role="search" className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search companies…"
            aria-label="Search companies"
            className="h-8 w-56 pl-8 text-[13px]"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </form>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Log out"
          onClick={handleLogout}
        >
          <LogOut />
        </Button>
      </div>
    </header>
  )
}
