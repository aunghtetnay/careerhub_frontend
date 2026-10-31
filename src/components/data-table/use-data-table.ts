import { useState } from 'react'
import {
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table'

import {
  dataTableFeatures,
  type DataTableFeatures,
  type DataTableInstance,
} from './table-features'

type UseDataTableOptions<TData extends RowData> = {
  data: TData[]
  columns: ColumnDef<DataTableFeatures, TData, unknown>[]
  /** Stable row identity — keeps selection correct across sorts and filters. */
  getRowId?: (row: TData, index: number) => string
  initialPageSize?: number
  initialSorting?: SortingState
  /** Decides which rows survive the toolbar's search box. */
  globalFilterFn?: (row: TData, query: string) => boolean
}

/**
 * Wires a table with the standard Career Hub feature set and owns its UI state.
 * Every admin grid goes through this so sorting, filtering, pagination,
 * selection, and column visibility behave identically everywhere.
 */
export function useDataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  initialPageSize = 10,
  initialSorting = [],
  globalFilterFn,
}: UseDataTableOptions<TData>): DataTableInstance<TData> {
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] =
    useState<ColumnVisibilityState>({})
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  })

  return useTable({
    features: dataTableFeatures,
    data,
    columns,
    getRowId,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      rowSelection,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    globalFilterFn: globalFilterFn
      ? (row, _columnId, filterValue) =>
          typeof filterValue !== 'string' || filterValue.trim() === ''
            ? true
            : globalFilterFn(row.original, filterValue.trim().toLowerCase())
      : undefined,
  })
}

/**
 * Column filter for "value is one of the selected options". Used by every
 * faceted dropdown in the toolbar.
 */
export function multiSelectFilter(
  row: { getValue: (columnId: string) => unknown },
  columnId: string,
  filterValue: unknown,
): boolean {
  if (!Array.isArray(filterValue) || filterValue.length === 0) return true
  return filterValue.includes(row.getValue(columnId))
}
