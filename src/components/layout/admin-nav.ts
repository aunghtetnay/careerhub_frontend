import {
  Briefcase,
  CalendarDays,
  ChartColumn,
  FileSignature,
  LayoutDashboard,
  Plug,
  Settings,
  Target,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { StaffRole } from '@/lib/auth-context'
import { HIRING_WRITE_ROLES } from '@/lib/permissions'

export type NavItem = {
  title: string
  url: string
  icon: LucideIcon
  /** Only highlights when the pathname matches exactly, not by prefix. */
  exact?: boolean
  /** Small trailing count, e.g. open requisitions. Wired to real data later. */
  badge?: string
  /** Staff roles that see this item. Omitted → every role. An INTERVIEWER
   * only gets the modules their job touches (Dashboard, Jobs, Candidates,
   * Interviews); everything else is scoped to the hiring roles. Enforced
   * for direct URL visits too, in `AdminLayout`. */
  roles?: readonly StaffRole[]
  /** Hidden while the company has no live membership. Settings is the only
   * module without this, because it is where a company goes to get one.
   *
   * Presentation only — the API refuses these modules regardless, which is
   * what actually stops a URL or a `curl`. */
  requiresMembership?: boolean
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

/**
 * Single source of truth for the admin sidebar. The header also reads this to
 * build its breadcrumb, so a route added here shows up in both places.
 * Ordered to follow the hiring flow: open a req → source → interview → offer → onboard.
 */
export const adminNav: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        title: 'Dashboard',
        url: '/admin',
        icon: LayoutDashboard,
        exact: true,
        requiresMembership: true,
      },
    ],
  },
  {
    label: 'Recruiting',
    items: [
      { title: 'Job Management', url: '/admin/jobs', icon: Briefcase, requiresMembership: true },
      {
        title: 'Hybrid Matching',
        url: '/admin/matching',
        icon: Target,
        roles: HIRING_WRITE_ROLES,
        requiresMembership: true,
      },
      {
        title: 'Candidate Pipeline',
        url: '/admin/candidates',
        icon: Users,
        requiresMembership: true,
      },
      {
        title: 'Interviews',
        url: '/admin/interviews',
        icon: CalendarDays,
        requiresMembership: true,
      },
      {
        title: 'Offers',
        url: '/admin/offers',
        icon: FileSignature,
        roles: HIRING_WRITE_ROLES,
        requiresMembership: true,
      },
    ],
  },
  {
    label: 'People',
    items: [
      {
        title: 'Onboarding',
        url: '/admin/onboarding',
        icon: UserPlus,
        roles: HIRING_WRITE_ROLES,
        requiresMembership: true,
      },
    ],
  },
  {
    label: 'Insights',
    items: [
      {
        title: 'Analytics',
        url: '/admin/analytics',
        icon: ChartColumn,
        roles: HIRING_WRITE_ROLES,
        requiresMembership: true,
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        title: 'Settings',
        url: '/admin/settings',
        icon: Settings,
        exact: true,
        roles: HIRING_WRITE_ROLES,
      },
      {
        title: 'HRIS Integration',
        url: '/admin/settings/integrations',
        icon: Plug,
        roles: HIRING_WRITE_ROLES,
        requiresMembership: true,
      },
    ],
  },
]

/** Flat list, longest URL first, so lookups prefer the most specific match. */
const flatNav = adminNav
  .flatMap((group) => group.items.map((item) => ({ ...group, ...item })))
  .sort((a, b) => b.url.length - a.url.length)

/** The nav groups a user can see — items filtered by `roles`, empty groups
 * dropped. */
export function visibleNav(
  canSee: (roles?: readonly StaffRole[]) => boolean,
  hasMembership = true,
): NavGroup[] {
  return adminNav
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => canSee(item.roles) && (hasMembership || !item.requiresMembership),
      ),
    }))
    .filter((group) => group.items.length > 0)
}

/** The nav item a pathname belongs to (most specific match), if any. */
export function navItemFor(pathname: string) {
  return flatNav.find((item) => isNavItemActive(item, pathname))
}

export function isNavItemActive(item: NavItem, pathname: string) {
  return item.exact ? pathname === item.url : pathname.startsWith(item.url)
}

export type Crumb = {
  label: string
  /** Rendered as a link. Omitted for a segment with nowhere to go — the
   * group labels ("Recruiting", "People") are headings in the sidebar, not
   * routes, so they stay plain text rather than becoming links that do
   * nothing. */
  to?: string
}

/**
 * The sub-pages. Each module's own URL is matched by prefix, so without
 * these a `/new` or `/edit` route produced exactly the same breadcrumb as
 * its list — "Recruiting › Offers" whether you were looking at the offers
 * or filling in a new one, with no way back to the list except the browser.
 */
const SUB_PAGES: { pattern: RegExp; label: string }[] = [
  { pattern: /^\/admin\/jobs\/new$/, label: 'New job' },
  { pattern: /^\/admin\/jobs\/[^/]+\/edit$/, label: 'Edit job' },
  { pattern: /^\/admin\/jobs\/[^/]+\/pipeline$/, label: 'Pipeline' },
  { pattern: /^\/admin\/interviews\/new$/, label: 'Schedule interview' },
  { pattern: /^\/admin\/offers\/new$/, label: 'New offer' },
]

/**
 * Breadcrumb trail for the current route, e.g.
 * ["Recruiting", "Offers", "New offer"] — where "Offers" links back to the
 * list. Falls back to the section name alone when no item matches.
 */
export function getBreadcrumb(pathname: string): Crumb[] {
  const match = flatNav.find((item) => isNavItemActive(item, pathname))
  if (!match) return [{ label: 'Admin' }]

  const sub = SUB_PAGES.find((page) => page.pattern.test(pathname))
  // The module is a link only when it is not where you already are;
  // a breadcrumb whose last segment links to the current page is noise.
  return sub
    ? [{ label: match.label }, { label: match.title, to: match.url }, { label: sub.label }]
    : [{ label: match.label }, { label: match.title }]
}
