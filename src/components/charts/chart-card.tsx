import { useState, type ReactNode } from 'react'
import { BarChart3, Table2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ViewToggleGroup, ViewToggleOption } from '@/components/view-toggle'

export type TableView = {
  columns: string[]
  /** One array per row, already formatted for display. */
  rows: (string | number)[][]
}

type ChartCardProps = {
  title: string
  description?: string
  /** Every chart ships a table twin — values must never be colour-only. */
  tableView: TableView
  children: ReactNode
  className?: string
}

/**
 * Frame for a single chart: title, description, and a chart/table toggle.
 *
 * The table view is not optional decoration — it is how a value stays readable
 * when colour cannot carry it (colour-vision deficiency, print, forced colours),
 * and it is the reason tooltips are allowed to be an enhancement rather than the
 * only way to read a number.
 */
export function ChartCard({
  title,
  description,
  tableView,
  children,
  className,
}: ChartCardProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')

  return (
    <Card className={cn('gap-0 py-0', className)}>
      <CardContent className="flex h-full flex-col p-4">
        <div className="flex items-start justify-between gap-3 pb-4">
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold">{title}</h2>
            {description && (
              <p className="pt-0.5 text-[11px] text-muted-foreground">
                {description}
              </p>
            )}
          </div>

          <ViewToggleGroup label={`${title} view`}>
            <ViewToggleOption
              active={view === 'chart'}
              onClick={() => setView('chart')}
              label="Chart"
            >
              <BarChart3 className="size-3.5" />
            </ViewToggleOption>
            <ViewToggleOption
              active={view === 'table'}
              onClick={() => setView('table')}
              label="Table"
            >
              <Table2 className="size-3.5" />
            </ViewToggleOption>
          </ViewToggleGroup>
        </div>

        {view === 'chart' ? (
          <div className="flex-1">{children}</div>
        ) : (
          <div className="flex-1 overflow-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  {tableView.columns.map((heading, index) => (
                    <TableHead
                      key={heading}
                      className={cn('px-3', index > 0 && 'text-right')}
                    >
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {tableView.rows.map((row) => (
                  <TableRow key={String(row[0])}>
                    {row.map((value, index) => (
                      <TableCell
                        key={index}
                        className={cn(
                          'px-3',
                          index > 0 && 'text-right tabular-nums',
                        )}
                      >
                        {value}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
