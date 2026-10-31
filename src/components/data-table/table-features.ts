import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  type Column,
  type ReactTable,
  type RowData,
} from '@tanstack/react-table'

/**
 * TanStack Table v9 is opt-in: you register only the features a table needs, and
 * the row-model factories travel in the same object. This is the one feature set
 * every Career Hub grid uses, so a table built with `useDataTable` always has the
 * same capabilities and the shared components below can be strongly typed.
 *
 * Add a feature here only if every grid wants it; otherwise compose a new set.
 */
export const dataTableFeatures = {
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,

  // Row models — the pipeline that turns `data` into visible rows.
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
}

export type DataTableFeatures = typeof dataTableFeatures

/** A table instance built by `useDataTable`. */
export type DataTableInstance<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData
>

/** A column belonging to such a table. */
export type DataTableColumn<TData extends RowData> = Column<
  DataTableFeatures,
  TData,
  unknown
>

/** Re-exported so the shared components can constrain their own generics. */
export type { RowData }
