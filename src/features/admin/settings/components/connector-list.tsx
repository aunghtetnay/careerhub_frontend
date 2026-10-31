import { Button } from '@/components/ui/button'
import { EntityLogo, StatusBadge, type StatusTone } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import {
  CONNECTOR_CATEGORIES,
  connectors,
  type Connector,
  type ConnectorStatus,
} from '../data/connectors'

const STATUS_TONE: Record<ConnectorStatus, StatusTone> = {
  Connected: 'success',
  'Not connected': 'neutral',
  'Action required': 'danger',
}

/** The setup flow a connector needs next, which is also the button label. */
const STATUS_ACTION: Record<ConnectorStatus, string> = {
  Connected: 'Manage',
  'Not connected': 'Connect',
  'Action required': 'Reconnect',
}

const lastSyncFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function ConnectorRow({ connector }: { connector: Connector }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <EntityLogo name={connector.name} className="size-8 rounded-lg text-[11px]" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-medium">{connector.name}</p>
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] leading-4 font-medium text-muted-foreground">
            {connector.authMethod}
          </span>
        </div>
        <p className="truncate pt-0.5 text-[11px] text-muted-foreground">
          {connector.description}
        </p>
      </div>

      <div className="hidden w-44 shrink-0 text-[11px] text-muted-foreground sm:block">
        {connector.lastSync
          ? `Last sync ${lastSyncFormatter.format(new Date(connector.lastSync))}`
          : 'Never synced'}
      </div>

      <div className="shrink-0">
        <StatusBadge
          label={connector.status}
          tone={STATUS_TONE[connector.status]}
        />
      </div>

      {/* TODO(api): open the provider's OAuth or API-key setup flow. */}
      <Button
        variant={connector.status === 'Not connected' ? 'default' : 'outline'}
        size="sm"
        className="w-24 shrink-0 text-[13px]"
      >
        {STATUS_ACTION[connector.status]}
      </Button>
    </li>
  )
}

export function ConnectorList() {
  return (
    <SectionCard
      title="Connectors"
      description="One HRIS at a time — an onboarding record carries a single sync state, so a second live HRIS would have nowhere to report."
      contentClassName="p-0"
    >
      {CONNECTOR_CATEGORIES.map((category) => (
        <section key={category} className="border-t first:border-t-0">
          <h3 className="border-b bg-muted/40 px-4 py-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {category}
          </h3>
          <ul className="divide-y">
            {connectors
              .filter((connector) => connector.category === category)
              .map((connector) => (
                <ConnectorRow key={connector.id} connector={connector} />
              ))}
          </ul>
        </section>
      ))}
    </SectionCard>
  )
}
