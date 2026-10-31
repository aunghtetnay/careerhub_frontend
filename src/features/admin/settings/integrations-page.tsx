import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useHires, useRetryHrisSync } from '@/features/admin/onboarding/api'
import { ConnectorList } from './components/connector-list'
import { FieldMappingTable } from './components/field-mapping-table'
import { SyncHealth } from './components/sync-health'
import { SyncLog } from './components/sync-log'
import { SyncSettingsForm } from './components/sync-settings-form'
import { countSyncStates, syncStatesByHire } from './data/connectors'

/**
 * The HRIS connector surface. Which HRIS ships first (Workday / BambooHR /
 * Gusto) is still open — see the context doc's open questions; BambooHR is the
 * placeholder connection in the mock catalogue.
 *
 * Everything on this screen reports against `hrisSync` on the onboarding
 * records (a real, company-scoped fetch — `useHires`, not a mock array).
 * Retrying a record goes through `useRetryHrisSync`, the same real
 * `PATCH /hires/:id` mutation Onboarding's own grid action already uses —
 * this screen used to layer a page-local "Pending" simulation over real data
 * instead of sending it (see the context doc's M19 note); that's gone now,
 * `syncStates` reads `companyHires` directly.
 */
export function IntegrationsPage() {
  const { companyId } = useCurrentCompany()
  const { data: companyHires = [] } = useHires(companyId)
  const retryHrisSync = useRetryHrisSync()

  const syncStates = useMemo(() => syncStatesByHire(companyHires), [companyHires])
  const counts = useMemo(() => countSyncStates(syncStates), [syncStates])

  function retry(hireId: string) {
    const hire = companyHires.find((candidate) => candidate.id === hireId)
    if (hire) retryHrisSync.mutate(hire)
  }

  function retryAllFailed() {
    for (const hire of companyHires) {
      if (hire.hrisSync === 'Failed') retryHrisSync.mutate(hire)
    }
  }

  return (
    <>
      <PageHeader
        title="HRIS Integration"
        description="Connect Career Hub to the system of record for employees."
        actions={
          <>
            <Button asChild variant="ghost" size="sm" className="text-[13px]">
              <Link to="/admin/settings">
                <ArrowLeft />
                Settings
              </Link>
            </Button>
            <Button
              size="sm"
              className="text-[13px]"
              disabled={counts.Failed === 0}
              onClick={retryAllFailed}
            >
              <RefreshCw />
              Retry {counts.Failed} failed
            </Button>
          </>
        }
      />

      <SyncHealth counts={counts} total={companyHires.length} />

      <div className="pt-4">
        <ConnectorList />
      </div>

      <div className="grid items-start gap-4 pt-4 lg:grid-cols-2">
        <SyncSettingsForm />
        <FieldMappingTable />
      </div>

      <div className="pt-4">
        <SyncLog hires={companyHires} states={syncStates} onRetry={retry} />
      </div>
    </>
  )
}
