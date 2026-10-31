import { Check, PlusCircle } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
export type FacetOption = {
  label: string
  value: string
  count?: number
}

/** Structural for the same variance reason as `DataTableColumnHeader`. */
type FilterableColumn = {
  getFilterValue: () => unknown
  setFilterValue: (value: unknown) => void
}

type DataTableFacetedFilterProps = {
  column?: FilterableColumn
  title: string
  options: FacetOption[]
}

/**
 * Multi-select column filter. Pairs with `multiSelectFilter` on the column def:
 * the filter value is an array of selected values, or undefined when empty.
 */
export function DataTableFacetedFilter({
  column,
  title,
  options,
}: DataTableFacetedFilterProps) {
  if (!column) return null

  const raw = column.getFilterValue()
  const selected = new Set(Array.isArray(raw) ? (raw as string[]) : [])

  const commit = (next: Set<string>) => {
    column.setFilterValue(next.size ? Array.from(next) : undefined)
  }

  const toggle = (value: string) => {
    const next = new Set(selected)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    commit(next)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-dashed text-[13px]"
        >
          <PlusCircle />
          {title}
          {selected.size > 0 && (
            <>
              <Separator orientation="vertical" className="mx-0.5 h-4" />
              <Badge
                variant="secondary"
                className="rounded px-1 text-[11px] font-medium"
              >
                {selected.size}
              </Badge>
            </>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuLabel className="text-[11px] tracking-wide text-muted-foreground uppercase">
          {title}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {options.map((option) => {
          const isSelected = selected.has(option.value)
          return (
            <DropdownMenuItem
              key={option.value}
              // Keep the menu open so several values can be picked in one go.
              onSelect={(event) => {
                event.preventDefault()
                toggle(option.value)
              }}
              className="text-[13px]"
            >
              <span
                className={cn(
                  'flex size-4 items-center justify-center rounded-[4px] border',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input',
                )}
              >
                {isSelected && <Check className="size-3" />}
              </span>
              <span className="flex-1 truncate">{option.label}</span>
              {option.count !== undefined && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {option.count}
                </span>
              )}
            </DropdownMenuItem>
          )
        })}

        {selected.size > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => column.setFilterValue(undefined)}
              className="justify-center text-[13px]"
            >
              Clear filter
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
