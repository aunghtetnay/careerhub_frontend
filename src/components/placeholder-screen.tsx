import type { ReactNode } from 'react'
import { Table2 } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'

type PlaceholderScreenProps = {
  title: string
  description: string
  actions?: ReactNode
  /** What this screen will do once it is built. */
  bullets?: string[]
  /** Set on screens whose main surface is a TanStack data grid. */
  dataTable?: {
    /** Columns the grid will carry, in display order. */
    columns: string[]
    /** Table behaviour beyond plain rendering. */
    features: string[]
  }
}

/**
 * Stand-in for an admin screen that has routing and chrome but no behaviour yet.
 * Each one states its own scope so the next session can pick a screen and build
 * it without re-deriving the requirements.
 */
export function PlaceholderScreen({
  title,
  description,
  actions,
  bullets,
  dataTable,
}: PlaceholderScreenProps) {
  return (
    <>
      <PageHeader title={title} description={description} actions={actions} />

      <div className="grid gap-4 lg:grid-cols-2">
        {bullets && bullets.length > 0 && (
          <Card>
            <CardContent>
              <p className="pb-3 text-[13px] font-medium">Planned for this screen</p>
              <ul className="flex flex-col gap-2">
                {bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex gap-2 text-[13px] text-muted-foreground"
                  >
                    <span
                      aria-hidden
                      className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground/60"
                    />
                    {bullet}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {dataTable && (
          <Card className="border-dashed">
            <CardContent>
              <div className="flex items-center gap-2 pb-3">
                <Table2 className="size-4 text-muted-foreground" />
                <p className="text-[13px] font-medium">
                  TanStack Data Table goes here
                </p>
              </div>
              <dl className="flex flex-col gap-3 text-[13px] text-muted-foreground">
                <div>
                  <dt className="font-medium text-foreground">Columns</dt>
                  <dd>{dataTable.columns.join(' · ')}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Table features</dt>
                  <dd>{dataTable.features.join(' · ')}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
