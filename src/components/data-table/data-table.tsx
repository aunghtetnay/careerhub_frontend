import type { ReactNode } from 'react'
import { flexRender } from '@tanstack/react-table'

import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DataTableInstance, RowData } from './table-features'

type DataTableProps<TData extends RowData> = {
  table: DataTableInstance<TData>
  /** Toolbar rendered above the grid, inside the same card. */
  toolbar?: ReactNode
  /** Pagination rendered below the grid, inside the same card. */
  pagination?: ReactNode
  /** Shown instead of rows when nothing matches. */
  emptyState?: ReactNode
  onRowClick?: (row: TData) => void
}

/**
 * Renders any table built by `useDataTable`. Purely presentational — all
 * behaviour lives on the table instance, so this component never needs to know
 * what the rows are.
 */
export function DataTable<TData extends RowData>({
  table,
  toolbar,
  pagination,
  emptyState,
  onRowClick,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows
  const columnCount = table.getAllLeafColumns().length

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      {toolbar}

      {/* Scrolls rather than clips. `overflow-hidden` on the card meant a
          grid wider than its container simply lost its right-hand columns
          with no scrollbar — and the actions menu is the last column, so
          every row action became unreachable at narrower widths. A column
          the user cannot get to is worse than one they have to scroll to. */}
      <div className="overflow-x-auto border-y">
        <Table>
          <TableHeader className="bg-muted/40">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    style={{ width: header.column.columnDef.meta?.width }}
                    className="px-3"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columnCount}
                  className="h-28 text-center whitespace-normal text-muted-foreground"
                >
                  {emptyState ?? 'No results.'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? 'selected' : undefined}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(onRowClick && 'cursor-pointer')}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="h-12 px-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination}
    </div>
  )
}
