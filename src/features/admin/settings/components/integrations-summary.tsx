import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import {
  connectors,
  countSyncStates,
  syncStatesByHire,
} from '../data/connectors'
import { HRIS_TONE } from '@/features/admin/onboarding/components/hris-tone'
import { HRIS_SYNC_STATES, useHires } from '@/features/admin/onboarding/api'

/**
 * The settings screen does not duplicate the integration screen — it states
 * where the connection stands and links out. Both read the same `hrisSync`
 * counts, so they can never disagree.
 */
export function IntegrationsSummary() {
  const { companyId } = useCurrentCompany()
  const { data: companyHires = [] } = useHires(companyId)
  const counts = countSyncStates(syncStatesByHire(companyHires))
  const connected = connectors.filter(
    (connector) => connector.status === 'Connected',
  )

  return (
    <SectionCard
      title="Integrations"
      description="HRIS, calendar, and e-signature connectors."
      action={
        <Button asChild variant="outline" size="sm" className="text-[13px]">
          <Link to="/admin/settings/integrations">
            Open HRIS Integration
            <ArrowRight />
          </Link>
        </Button>
      }
    >
      <p className="text-[13px] text-muted-foreground">
        {connected.length} of {connectors.length} connectors are live:{' '}
        {connected.map((connector) => connector.name).join(', ')}. Field
        mapping, sync triggers, and the per-record sync log live on the
        dedicated screen.
      </p>

      <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3">
        {HRIS_SYNC_STATES.map((state) => (
          <div key={state} className="flex items-center gap-2">
            <dt>
              <StatusBadge label={state} tone={HRIS_TONE[state]} />
            </dt>
            <dd className="text-[13px] font-medium tabular-nums">
              {counts[state]}
            </dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  )
}
