/**
 * Mock connector catalogue and field mapping for /admin/settings/integrations.
 *
 * **Sync state is not defined here.** The only source of truth for whether a
 * hire reached the HRIS is `hrisSync` on the onboarding records
 * (`features/admin/onboarding/data/hires.ts`); this module just reads it. Add a
 * second copy of that state and the two screens will disagree.
 */

import { HRIS_SYNC_STATES, type Hire, type HrisSync } from '@/features/admin/onboarding/api'

/* -------------------------------------------------------------------------- */
/* Connectors                                                                  */
/* -------------------------------------------------------------------------- */

export type ConnectorCategory = 'HRIS' | 'Calendar' | 'E-signature'

export const CONNECTOR_STATUSES = [
  'Connected',
  'Not connected',
  'Action required',
] as const
export type ConnectorStatus = (typeof CONNECTOR_STATUSES)[number]

export type Connector = {
  id: string
  name: string
  category: ConnectorCategory
  description: string
  status: ConnectorStatus
  /** How the connection is established — drives the setup button's label. */
  authMethod: 'OAuth' | 'API key'
  /** ISO timestamp of the last successful sync; null when never connected. */
  lastSync: string | null
}

/**
 * Exactly one HRIS is connected, because the onboarding records carry a single
 * `hrisSync` field — there is nowhere to record which of several systems a hire
 * reached. BambooHR is a placeholder: which HRIS ships first is still an open
 * question in the context doc.
 */
export const connectors: Connector[] = [
  {
    id: 'CON-bamboohr',
    name: 'BambooHR',
    category: 'HRIS',
    description: 'Employee records, departments, and reporting lines.',
    status: 'Connected',
    authMethod: 'API key',
    lastSync: '2026-09-20T06:15:00',
  },
  {
    id: 'CON-workday',
    name: 'Workday',
    category: 'HRIS',
    description: 'Enterprise HCM. Requires an integration system user.',
    status: 'Not connected',
    authMethod: 'OAuth',
    lastSync: null,
  },
  {
    id: 'CON-gusto',
    name: 'Gusto',
    category: 'HRIS',
    description: 'Payroll-first HRIS for smaller teams.',
    status: 'Not connected',
    authMethod: 'OAuth',
    lastSync: null,
  },
  {
    id: 'CON-google-calendar',
    name: 'Google Calendar',
    category: 'Calendar',
    description: 'Two-way availability and interview invitations.',
    status: 'Connected',
    authMethod: 'OAuth',
    lastSync: '2026-09-20T07:40:00',
  },
  {
    id: 'CON-outlook',
    name: 'Microsoft Outlook',
    category: 'Calendar',
    description: 'Availability and invitations for Microsoft 365 tenants.',
    status: 'Not connected',
    authMethod: 'OAuth',
    lastSync: null,
  },
  {
    id: 'CON-docusign',
    name: 'DocuSign',
    category: 'E-signature',
    description: 'Offer letter signatures and countersignatures.',
    status: 'Action required',
    authMethod: 'OAuth',
    lastSync: '2026-08-31T11:02:00',
  },
]

export const CONNECTOR_CATEGORIES: ConnectorCategory[] = [
  'HRIS',
  'Calendar',
  'E-signature',
]

/* -------------------------------------------------------------------------- */
/* Sync settings                                                               */
/* -------------------------------------------------------------------------- */

export const SYNC_TRIGGERS = [
  'On offer acceptance',
  'On onboarding completion',
  'Manual only',
] as const
export type SyncTrigger = (typeof SYNC_TRIGGERS)[number]

export const SYNC_DIRECTIONS = [
  'Career Hub → HRIS',
  'Two-way',
] as const
export type SyncDirection = (typeof SYNC_DIRECTIONS)[number]

export type SyncSettings = {
  trigger: SyncTrigger
  direction: SyncDirection
  /** Retry a failed push automatically before surfacing it in the log. */
  autoRetry: boolean
}

export const syncSettings: SyncSettings = {
  trigger: 'On onboarding completion',
  direction: 'Career Hub → HRIS',
  autoRetry: true,
}

/* -------------------------------------------------------------------------- */
/* Field mapping                                                               */
/* -------------------------------------------------------------------------- */

export type FieldMapping = {
  /** Field on the Career Hub side, named after the data model sketch. */
  source: string
  /** Field on the HRIS employee record; null when nothing is mapped yet. */
  target: string | null
  required: boolean
}

export const fieldMappings: FieldMapping[] = [
  { source: 'hire.name', target: 'employee.displayName', required: true },
  { source: 'candidate.email', target: 'employee.workEmail', required: true },
  { source: 'hire.role', target: 'employee.jobTitle', required: true },
  { source: 'hire.department', target: 'employee.department', required: true },
  { source: 'hire.startDate', target: 'employee.hireDate', required: true },
  { source: 'hire.owner', target: 'employee.reportsTo', required: false },
  {
    source: 'job.employmentType',
    target: 'employee.employmentStatus',
    required: false,
  },
  { source: 'job.location', target: null, required: false },
  { source: 'offer.compensation.base', target: null, required: true },
]

/* -------------------------------------------------------------------------- */
/* Per-record sync state — read from the onboarding records                    */
/* -------------------------------------------------------------------------- */

/**
 * Why a push failed. Presentation detail only: the *state* still comes from
 * `hrisSync`, and anything not listed falls back to the generic reason.
 */
const FAILURE_REASONS: Record<string, string> = {
  'HIR-7009': 'No HRIS department matches “Customer”.',
  'HIR-7016': 'Duplicate work email already on an employee record.',
}

const GENERIC_FAILURE = 'The connector rejected the record.'

/** One line explaining what each state means for this hire. */
export function syncDetail(hireId: string, state: HrisSync): string {
  switch (state) {
    case 'Synced':
      return 'Employee record created in BambooHR.'
    case 'Pending':
      return 'Queued — pushes when onboarding completes.'
    case 'Failed':
      return FAILURE_REASONS[hireId] ?? GENERIC_FAILURE
    case 'Not started':
      return 'Not queued yet; onboarding has not started.'
  }
}

/**
 * Hire id → sync state, read straight off the onboarding records — passed in
 * rather than imported, since `Hire` is now a real, company-scoped fetch
 * (`useHires`), not a global mock array. `hrisSync` itself is the only
 * source of truth for this; a retry goes through a real `PATCH /hires/:id`
 * (`useRetryHrisSync`) and this just reflects whatever that mutation leaves
 * behind on refetch, not a separate copy the screen owns.
 */
export function syncStatesByHire(hires: Hire[]): Record<string, HrisSync> {
  return Object.fromEntries(hires.map((hire) => [hire.id, hire.hrisSync]))
}

export function countSyncStates(
  states: Record<string, HrisSync>,
): Record<HrisSync, number> {
  const counts = Object.fromEntries(
    HRIS_SYNC_STATES.map((state) => [state, 0]),
  ) as Record<HrisSync, number>

  for (const state of Object.values(states)) counts[state] += 1
  return counts
}
