import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { DateRange } from 'react-day-picker'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PERIOD_PRESETS,
  customRange,
  formatPeriod,
  resolvePreset,
  type PeriodPreset,
  type ReportingPeriod,
} from '@/lib/reporting-period'

type Props = {
  period: ReportingPeriod
  onChange: (period: ReportingPeriod) => void
}

/**
 * One control scoping every panel on the screen it sits on — never a filter
 * per chart. Two numbers on one page covering two different windows is the
 * fastest way to make a report untrustworthy.
 *
 * The named presets are what people actually ask for ("how did we do this
 * year"); the custom range is the escape hatch. Both end up as two absolute
 * instants before they reach the API — see `lib/reporting-period`.
 */
export function PeriodPicker({ period, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange | undefined>({
    from: period.from,
    to: period.to,
  })

  function choosePreset(preset: PeriodPreset) {
    if (preset === 'Custom range') {
      // Selecting it only opens the calendar — the period does not change
      // until two dates are actually picked, so the screen never blanks
      // out mid-choice.
      setOpen(true)
      return
    }
    onChange({ preset, ...resolvePreset(preset) })
  }

  function applyCustom() {
    if (!draft?.from || !draft.to) return
    onChange({ preset: 'Custom range', ...customRange(draft.from, draft.to) })
    setOpen(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={period.preset} onValueChange={(value) => choosePreset(value as PeriodPreset)}>
        <SelectTrigger
          aria-label="Reporting period"
          className="w-[170px] text-[13px]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIOD_PRESETS.map((preset) => (
            <SelectItem key={preset} value={preset} className="text-[13px]">
              {preset}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="text-[13px] font-normal">
            <CalendarDays />
            {/* The resolved dates, always — a label saying only "This year"
                leaves the reader guessing whether it runs to today or to
                December. */}
            <span className="tabular-nums">{formatPeriod(period)}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="range"
            defaultMonth={period.from}
            selected={draft}
            onSelect={setDraft}
            numberOfMonths={2}
            disabled={{ after: new Date() }}
            autoFocus
          />
          <div className="flex items-center justify-between gap-2 border-t p-3">
            <p className="text-[12px] text-muted-foreground">
              {draft?.from && draft.to
                ? formatPeriod(customRange(draft.from, draft.to))
                : 'Pick a start and end date.'}
            </p>
            <Button size="sm" className="text-[13px]" disabled={!draft?.from || !draft.to} onClick={applyCustom}>
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
