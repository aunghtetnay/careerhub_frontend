import { Clock } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const HOURS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, '0'),
)
// 15-minute steps — matches the granularity `durationMins` already uses.
const MINUTES = ['00', '15', '30', '45']

type TimePickerProps = {
  /** `HH:mm`, 24-hour. */
  value: string
  onChange: (value: string) => void
  id?: string
  disabled?: boolean
  'aria-invalid'?: boolean
}

/**
 * Hour/minute `Select` pair inside one bordered shell, styled to match
 * `Input`'s height — the Shadcn-native stand-in for `<input type="time">`.
 * There is no first-party Shadcn time picker; this is the documented
 * community pattern (two selects) rather than a bespoke spinner widget.
 */
export function TimePicker({
  value,
  onChange,
  id,
  disabled,
  ...props
}: TimePickerProps) {
  const [hour, minute] = value ? value.split(':') : ['', '']
  const invalid = props['aria-invalid']

  return (
    <div
      className={cn(
        'flex h-9 items-center gap-1 rounded-md border border-input bg-transparent px-2 shadow-xs dark:bg-input/30',
        invalid && 'border-destructive ring-destructive/20 dark:ring-destructive/40',
      )}
    >
      <Clock aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />

      <Select
        value={hour}
        onValueChange={(next) => onChange(`${next}:${minute || '00'}`)}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          className="h-7 w-14 border-0 px-1 text-[13px] shadow-none focus-visible:ring-0"
          aria-invalid={invalid}
        >
          <SelectValue placeholder="HH" />
        </SelectTrigger>
        <SelectContent>
          {HOURS.map((h) => (
            <SelectItem key={h} value={h} className="text-[13px]">
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <span aria-hidden className="text-muted-foreground">
        :
      </span>

      <Select
        value={minute}
        onValueChange={(next) => onChange(`${hour || '09'}:${next}`)}
        disabled={disabled}
      >
        <SelectTrigger
          className="h-7 w-14 border-0 px-1 text-[13px] shadow-none focus-visible:ring-0"
          aria-invalid={invalid}
        >
          <SelectValue placeholder="MM" />
        </SelectTrigger>
        <SelectContent>
          {MINUTES.map((m) => (
            <SelectItem key={m} value={m} className="text-[13px]">
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
