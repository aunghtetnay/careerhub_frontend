import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableViewOptions } from './data-table-view-options'
import type { DataTableInstance, RowData } from './table-features'

type DataTableToolbarProps<TData extends RowData> = {
  table: DataTableInstance<TData>
  searchPlaceholder?: string
  /** Faceted filter dropdowns, rendered next to the search box. */
  filters?: ReactNode
  /** Actions pinned to the right, before the view options. */
  actions?: ReactNode
}

export function DataTableToolbar<TData extends RowData>({
  table,
  searchPlaceholder = 'Search…',
  filters,
  actions,
}: DataTableToolbarProps<TData>) {
  const globalFilter = table.state.globalFilter ?? ''
  const isFiltered =
    table.state.columnFilters.length > 0 || String(globalFilter).length > 0

  return (
    <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
      <div className="relative min-w-40 flex-1 sm:max-w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={String(globalFilter)}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
          placeholder={searchPlaceholder}
          className="h-8 pl-8 text-[13px]"
        />
      </div>

      {filters}

      {isFiltered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[13px]"
          onClick={() => {
            table.resetColumnFilters()
            table.setGlobalFilter('')
          }}
        >
          Reset
          <X />
        </Button>
      )}

      <div className="ml-auto flex items-center gap-2">
        {actions}
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
