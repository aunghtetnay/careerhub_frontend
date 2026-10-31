import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SectionCard } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import {
  usePipelineStageConfig,
  useUpdateStageLabel,
  useUpdateStageOrder,
} from '@/features/admin/candidates/pipeline-stage-config-api'

const MIN_LABEL_LENGTH = 2
const MAX_LABEL_LENGTH = 32

export function StagesSection() {
  const { companyId } = useCurrentCompany()
  const { data: stages = [], isLoading, isError } = usePipelineStageConfig(companyId)
  const updateLabel = useUpdateStageLabel()
  const updateOrder = useUpdateStageOrder()

  // Buffers only the rows currently being edited — cleared as soon as a rename
  // commits, so the rendered value falls back to the server's own `label`
  // rather than needing an effect to re-sync local state from the fetch
  // (see `AdminLayout`'s `effectiveCompanyId` for the same derived-during-
  // render pattern, used for the same reason: syncing local state from an
  // async fetch inside a `useEffect` trips this project's
  // `react-hooks/set-state-in-effect` lint rule).
  const [labelEdits, setLabelEdits] = useState<Record<string, string>>({})

  function commitLabel(id: string, serverLabel: string) {
    const edited = labelEdits[id]?.trim()
    if (edited !== undefined && edited.length >= MIN_LABEL_LENGTH && edited !== serverLabel) {
      updateLabel.mutate(id, edited)
    }
    setLabelEdits((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  /** Swaps a stage with its neighbour's `order`; `to` outside the list is a
   * no-op. */
  function move(index: number, to: number) {
    if (to < 0 || to >= stages.length) return
    const current = stages[index]
    const neighbour = stages[to]
    updateOrder.mutate(current.id, neighbour.order)
    updateOrder.mutate(neighbour.id, current.order)
  }

  return (
    <SectionCard
      title="Pipeline stages"
      description="The order candidates move through. Rename or reorder — every company has the same six stages."
    >
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-destructive">
          Couldn't load pipeline stages. Try reloading the page.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {stages.map((stage, index) => (
            <li
              key={stage.id}
              className="flex items-center gap-2 rounded-lg border bg-background px-2 py-1.5"
            >
              <GripVertical
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground/60"
              />
              <span className="w-5 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {index + 1}
              </span>

              <Input
                value={labelEdits[stage.id] ?? stage.label}
                onChange={(event) =>
                  setLabelEdits((current) => ({ ...current, [stage.id]: event.target.value }))
                }
                onBlur={() => commitLabel(stage.id, stage.label)}
                maxLength={MAX_LABEL_LENGTH}
                aria-label={`Stage ${index + 1} name`}
                className="h-8 max-w-64 text-[13px]"
              />

              <div className="ml-auto flex items-center gap-0.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                  aria-label={`Move ${stage.label} up`}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={index === stages.length - 1}
                  onClick={() => move(index, index + 1)}
                  aria-label={`Move ${stage.label} down`}
                >
                  <ArrowDown />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  )
}
