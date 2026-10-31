import { Checkbox } from '@/components/ui/checkbox'
import { PersonAvatar } from '@/components/data-table'

type PeoplePickerProps = {
  names: string[]
  selected: string[]
  onChange: (next: string[]) => void
}

/**
 * Checkbox list for picking a set of people on a form — an interview panel,
 * an approval chain, anywhere a form field needs several names rather than
 * one. There is no multi-select combobox in the design system yet —
 * `DataTableFacetedFilter` is the closest thing, but it is wired to a table
 * column's filter value, not a form field, so this is a plain bordered list
 * rather than bending that component to a job it wasn't built for.
 *
 * Started as `interviews/components/panel-picker.tsx` (`PanelPicker`);
 * promoted here and renamed when Offer Management's approvers field became
 * the second consumer.
 */
export function PeoplePicker({ names, selected, onChange }: PeoplePickerProps) {
  function toggle(name: string) {
    onChange(
      selected.includes(name)
        ? selected.filter((existing) => existing !== name)
        : [...selected, name],
    )
  }

  return (
    <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto rounded-md border p-1">
      {names.map((name) => {
        const isChecked = selected.includes(name)
        return (
          <label
            key={name}
            className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-[13px] hover:bg-accent"
          >
            <Checkbox
              checked={isChecked}
              onCheckedChange={() => toggle(name)}
            />
            <PersonAvatar name={name} className="size-5" />
            <span className="truncate">{name}</span>
          </label>
        )
      })}
    </div>
  )
}
