import { downloadCsv, type CsvColumn } from '@/lib/csv'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import {
  DataTable,
  DataTableFacetedFilter,
  DataTablePagination,
  DataTableToolbar,
  ViewTabs,
  useDataTable,
} from '@/components/data-table'
import { createOfferColumns } from './components/offer-columns'
import { WithdrawOfferDialog } from './components/withdraw-offer-dialog'
import { OfferSummarySheet } from './components/offer-summary-sheet'
import {
  OFFER_STATUSES,
  useOffers,
  useRequestApproval,
  useSendOffer,
  useWithdrawOffer,
  type Offer,
  type OfferStatus,
} from './api'

type StatusView = OfferStatus | 'All'

const STATUS_VIEWS: StatusView[] = ['All', ...OFFER_STATUSES]

/** Which fields the toolbar's search box looks at. */
function matchesQuery(offer: Offer, query: string) {
  return [
    offer.candidateName,
    offer.id,
    offer.role,
    offer.department,
    offer.owner,
    ...offer.approvers,
  ].some((field) => field.toLowerCase().includes(query))
}

/** Exported columns, chosen for a spreadsheet rather than mirroring the
 * grid: the on-screen table hides fields behind a drawer, and an export
 * that omitted them would be worth less than the copy-paste it replaces. */
const EXPORT_COLUMNS: CsvColumn<Offer>[] = [
  { header: 'Candidate', value: (row: Offer) => row.candidateName },
  { header: 'Role', value: (row: Offer) => row.role },
  { header: 'Department', value: (row: Offer) => row.department },
  { header: 'Status', value: (row: Offer) => row.status },
  { header: 'Base salary', value: (row: Offer) => row.baseSalary },
  { header: 'Currency', value: (row: Offer) => row.currency },
  { header: 'Equity', value: (row: Offer) => row.equity },
  { header: 'Start date', value: (row: Offer) => row.startDate },
  { header: 'Approvals', value: (row: Offer) => `${row.approvalsReceived}/${row.approvers.length}` },
  { header: 'Owner', value: (row: Offer) => row.owner },
  { header: 'Last updated', value: (row: Offer) => row.updatedAt },
]

export function OffersPage() {
  const { companyId } = useCurrentCompany()
  const [statusView, setStatusView] = useState<StatusView>('All')
  const [viewOffer, setViewOffer] = useState<Offer | null>(null)
  const [withdrawTarget, setWithdrawTarget] = useState<Offer | null>(null)

  const { data: companyOffers = [], isLoading, isError } = useOffers(companyId)
  const requestApproval = useRequestApproval()
  const sendOffer = useSendOffer()
  const withdrawOffer = useWithdrawOffer()

  const columns = createOfferColumns({
    onViewOfferLetter: setViewOffer,
    onRequestApproval: (offer) => requestApproval.mutate(offer),
    onSendOffer: (offer) => sendOffer.mutate(offer),
    onWithdrawOffer: setWithdrawTarget,
  })

  const visibleOffers = useMemo(
    () =>
      statusView === 'All'
        ? companyOffers
        : companyOffers.filter((offer) => offer.status === statusView),
    [companyOffers, statusView],
  )

  const countByStatus = useMemo(() => {
    const counts = new Map<StatusView, number>([['All', companyOffers.length]])
    for (const status of OFFER_STATUSES) {
      counts.set(status, companyOffers.filter((offer) => offer.status === status).length)
    }
    return counts
  }, [companyOffers])

  const table = useDataTable({
    data: visibleOffers,
    columns,
    getRowId: (offer) => offer.id,
    initialSorting: [{ id: 'updatedAt', desc: true }],
    globalFilterFn: matchesQuery,
  })

  const statusOptions = useMemo(
    () =>
      OFFER_STATUSES.map((status) => ({
        label: status,
        value: status,
        count: countByStatus.get(status) ?? 0,
      })),
    [countByStatus],
  )

  const ownerOptions = useMemo(() => {
    const owners = Array.from(new Set(companyOffers.map((offer) => offer.owner))).sort()
    return owners.map((owner) => ({
      label: owner,
      value: owner,
      count: companyOffers.filter((offer) => offer.owner === owner).length,
    }))
  }, [companyOffers])

  const selectedCount = Object.keys(table.state.rowSelection).length

  return (
    <>
      <PageHeader
        title="Offer Management"
        description="Build offers, route approvals, and track signatures."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]"
              onClick={() =>
                downloadCsv(
                  'offers',
                  EXPORT_COLUMNS,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                )
              }
            >
              <Download />
              <span className="hidden sm:inline">Export</span>
            </Button>
            <Button size="sm" className="text-[13px]" asChild>
              <Link to="/admin/offers/new">
                <Plus />
                Create offer
              </Link>
            </Button>
          </>
        }
      />

      <OfferSummarySheet
        offer={viewOffer}
        onOpenChange={(open) => {
          if (!open) setViewOffer(null)
        }}
      />

      <WithdrawOfferDialog
        offer={withdrawTarget}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null)
        }}
        onConfirm={(offer) => {
          withdrawOffer.mutate(offer)
          setWithdrawTarget(null)
        }}
      />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load offers. Try reloading the page.
        </p>
      ) : (
        <>
          <ViewTabs
            label="Filter offers by status"
            tabs={STATUS_VIEWS.map((view) => ({
              value: view,
              count: countByStatus.get(view) ?? 0,
            }))}
            value={statusView}
            onChange={setStatusView}
          />

          <DataTable
            table={table}
            // Same reason as the candidate grid: the summary sheet was only
            // reachable from the row actions menu, which is the last column
            // and the first thing to go when the grid is wider than its
            // container.
            onRowClick={setViewOffer}
            toolbar={
              <DataTableToolbar
                table={table}
                searchPlaceholder="Search candidates, roles, approvers…"
                filters={
                  <>
                    <DataTableFacetedFilter
                      column={table.getColumn('status')}
                      title="Status"
                      options={statusOptions}
                    />
                    <DataTableFacetedFilter
                      column={table.getColumn('owner')}
                      title="Owner"
                      options={ownerOptions}
                    />
                  </>
                }
                actions={
                  selectedCount > 0 ? (
                    <Button variant="outline" size="sm" className="text-[13px]">
                      Bulk actions ({selectedCount})
                    </Button>
                  ) : null
                }
              />
            }
            pagination={<DataTablePagination table={table} />}
            emptyState="No offers match these filters."
          />
        </>
      )}
    </>
  )
}
