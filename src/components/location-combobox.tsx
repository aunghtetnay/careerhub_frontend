import { useMemo, useRef, useState } from 'react'
import { Check, ChevronsUpDown, MapPin } from 'lucide-react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  LOCATION_GROUPS,
  REMOTE_LOCATION,
} from '@/features/admin/jobs/data/locations'

/**
 * Searchable location picker: a curated global list for consistent spelling,
 * but never a closed vocabulary — whatever the recruiter types is offered as
 * "Use …" and saved verbatim, so a city the list has never heard of can still
 * be posted. Built on Popover + Input rather than a command-palette
 * dependency; the list is ~110 entries, small enough to filter in render.
 */
export function LocationCombobox({
  id,
  value,
  onChange,
  invalid,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  const needle = query.trim().toLowerCase()

  const groups = useMemo(() => {
    if (needle === '') {
      return [
        { region: 'Anywhere', cities: [REMOTE_LOCATION] },
        ...LOCATION_GROUPS,
      ]
    }
    return [{ region: 'Anywhere', cities: [REMOTE_LOCATION] }, ...LOCATION_GROUPS]
      .map((group) => ({
        region: group.region,
        cities: group.cities.filter((city) => city.toLowerCase().includes(needle)),
      }))
      .filter((group) => group.cities.length > 0)
  }, [needle])

  const exactMatch = groups.some((group) =>
    group.cities.some((city) => city.toLowerCase() === needle),
  )

  function pick(city: string) {
    onChange(city)
    setQuery('')
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          className={cn(
            'w-full justify-between px-3 font-normal text-[13px]',
            value === '' && 'text-muted-foreground',
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{value === '' ? 'Select a location' : value}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[--radix-popover-trigger-width] min-w-64 p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
        }}
      >
        <div className="border-b p-2">
          <Input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search cities, or type your own…"
            className="h-8 text-[13px]"
            aria-label="Search locations"
          />
        </div>

        <div className="max-h-64 overflow-y-auto p-1">
          {groups.map((group) => (
            <div key={group.region}>
              <div className="px-2 pt-2 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {group.region}
              </div>
              {group.cities.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => pick(city)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[13px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <Check
                    className={cn(
                      'size-3.5 shrink-0',
                      city === value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <span className="truncate">{city}</span>
                </button>
              ))}
            </div>
          ))}

          {needle !== '' && !exactMatch ? (
            <button
              type="button"
              onClick={() => pick(query.trim())}
              className="mt-1 flex w-full items-center gap-2 rounded-sm border-t px-2 py-2 text-left text-[13px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            >
              <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">
                Use “<span className="font-medium">{query.trim()}</span>”
              </span>
            </button>
          ) : null}

          {groups.length === 0 && needle === '' ? (
            <p className="px-2 py-3 text-[13px] text-muted-foreground">No locations.</p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
