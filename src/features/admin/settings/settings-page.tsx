import { useSearchParams } from 'react-router-dom'
import { Building2, CreditCard, ListOrdered, Lock, Users } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { usePermissions } from '@/lib/permissions'
import { CompanyProfileForm } from './components/company-profile-form'
import {
  SettingsNav,
  type SettingsNavItem,
  type SettingsSectionId,
} from './components/settings-nav'
import { StagesSection } from './components/stages-section'
import { TeamSection } from './components/team-section'
import { usePlatformAccess } from '@/features/admin/membership/api'
import {
  MembershipLocked,
  MembershipSection,
} from '@/features/admin/membership/membership-section'

/**
 * Company profile is deliberately **not** membership-gated: a company may
 * need to finish its details before anyone will activate it, and locking
 * that would be a loop with no exit. Membership is never gated either, for
 * the same reason.
 */
const MEMBERSHIP_GATED: SettingsSectionId[] = ['team', 'stages']

const SECTIONS: Omit<SettingsNavItem, 'locked'>[] = [
  { id: 'company', title: 'Company profile', icon: Building2 },
  { id: 'team', title: 'Team and roles', icon: Users },
  { id: 'stages', title: 'Pipeline stages', icon: ListOrdered },
  { id: 'membership', title: 'Membership', icon: CreditCard },
]

/**
 * Workspace configuration. Unlike the recruiting screens this is a
 * form-and-sections surface, not a grid — the shared frame is
 * `components/settings-section.tsx` rather than `components/data-table/`.
 *
 * Section state is local: deep-linking a section (`?section=team`) is worth
 * doing once the screen is wired to an API and a save can fail mid-edit.
 */
export function SettingsPage() {
  const { companyId } = useCurrentCompany()
  const [searchParams, setSearchParams] = useSearchParams()
  // Deep-linkable, so the sidebar and the locked-module redirect can send
  // someone straight to Membership rather than to Settings generally.
  const section = (searchParams.get('section') as SettingsSectionId | null) ?? 'company'
  const setSection = (next: SettingsSectionId) =>
    setSearchParams(next === 'company' ? {} : { section: next }, { replace: true })
  const { isAdmin } = usePermissions()
  // Same hook as the sidebar and the route guard, so the three cannot
  // disagree — and so a platform operator, who bypasses the gate, is not
  // shown padlocks on sections they can use.
  const { hasAccess, isLoading: membershipLoading, membership } = usePlatformAccess()
  const locked = !membershipLoading && !hasAccess
  const gated = locked && MEMBERSHIP_GATED.includes(section)
  // Company, Team, and Pipeline stages are ADMIN-only on the API. Other
  // hiring roles still see them, read-only: a disabled <fieldset> turns off
  // every input, select, and button inside in one place, so no section can
  // leave a control live by omission. Integrations stays usable — its retry
  // action is a hire write, which these roles are allowed.
  const adminOnly = section === 'company' || section === 'team' || section === 'stages'
  const readOnly = adminOnly && !isAdmin

  return (
    <>
      <PageHeader
        title="Settings"
        description="Workspace configuration for the talent team."
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        <SettingsNav
          items={SECTIONS.map((item) => ({
            ...item,
            locked: locked && MEMBERSHIP_GATED.includes(item.id),
          }))}
          value={section}
          onChange={setSection}
        />

        <div className="min-w-0 flex-1">
          {readOnly && (
            <p className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-[12.5px] text-muted-foreground">
              <Lock aria-hidden className="size-3.5 shrink-0" />
              Only admins can change this section. You can view it.
            </p>
          )}
          {/* The gated sections are not rendered at all rather than
              rendered disabled: they would fire their own API calls on
              mount, every one of which the membership guard refuses, and a
              screen full of failed requests is a worse answer than a clear
              one. The API is the enforcement either way. */}
          {gated ? (
            <MembershipLocked membership={membership} />
          ) : (
            <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0">
              {section === 'company' && <CompanyProfileForm key={companyId} />}
              {section === 'team' && <TeamSection />}
              {section === 'stages' && <StagesSection />}
              {section === 'membership' && <MembershipSection />}
            </fieldset>
          )}
        </div>
      </div>
    </>
  )
}
