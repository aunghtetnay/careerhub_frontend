import { useState } from 'react'
import { format, parse } from 'date-fns'
import { CalendarIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const VALUE_FORMAT = 'yyyy-MM-dd'
const DISPLAY_FORMAT = 'd MMM yyyy'

type DatePickerProps = {
  /** `yyyy-MM-dd`, matching every other date field in the mock data. */
  value: string
  onChange: (value: string) => void
  id?: string
  placeholder?: string
  disabled?: boolean
  'aria-invalid'?: boolean
}

/**
 * Popover + Calendar, the standard Shadcn date-picker composition — never a
 * bare `<input type="date">`. `date-fns` does the string↔Date conversion; the
 * value stays a plain `yyyy-MM-dd` string on the outside so it slots into a
 * Zod string schema exactly like `Input` did.
 */
export function DatePicker({
  value,
  onChange,
  id,
  placeholder = 'Pick a date',
  disabled,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const selected = value ? parse(value, VALUE_FORMAT, new Date()) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={props['aria-invalid']}
          className={cn(
            'w-full justify-start text-[13px] font-normal',
            !value && 'text-muted-foreground',
          )}
        >
          <CalendarIcon className="size-3.5" />
          {selected ? format(selected, DISPLAY_FORMAT) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            if (!date) return
            onChange(format(date, VALUE_FORMAT))
            setOpen(false)
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  )
}
