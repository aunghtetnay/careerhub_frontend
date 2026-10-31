import { Building2, LayoutDashboard, MessageSquare, type LucideIcon } from 'lucide-react'

export type PlatformNavItem = {
  title: string
  url: string
  icon: LucideIcon
  exact?: boolean
}

export type PlatformNavGroup = {
  label: string
  items: PlatformNavItem[]
}

/**
 * Same shape as `admin-nav.ts`, kept as its own small copy rather than a
 * shared factory — two nav groups isn't enough repetition yet to justify
 * generalizing `admin-nav.ts` into one, and the two surfaces (one company's
 * portal vs. every company) are different enough audiences to want their own
 * config even once a third one shows up.
 */
export const platformNav: PlatformNavGroup[] = [
  {
    label: 'Platform',
    items: [
      { title: 'Dashboard', url: '/platform', icon: LayoutDashboard, exact: true },
      { title: 'Companies', url: '/platform/companies', icon: Building2 },
      { title: 'Demo requests', url: '/platform/demo-requests', icon: MessageSquare },
    ],
  },
]

const flatNav = platformNav
  .flatMap((group) => group.items.map((item) => ({ ...group, ...item })))
  .sort((a, b) => b.url.length - a.url.length)

export function isPlatformNavItemActive(item: PlatformNavItem, pathname: string) {
  return item.exact ? pathname === item.url : pathname.startsWith(item.url)
}

export function getPlatformBreadcrumb(pathname: string): string[] {
  const match = flatNav.find((item) => isPlatformNavItemActive(item, pathname))
  // Company detail (`/platform/companies/:companyId`) isn't its own nav item,
  // but it starts with the Companies item's url, and `flatNav` checks the
  // longest url first, so it matches "Companies" here rather than falling
  // through to this fallback — the fallback is only for a route outside both
  // nav items entirely.
  return match ? [match.label, match.title] : ['Platform', 'Company detail']
}
