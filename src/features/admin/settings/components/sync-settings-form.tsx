import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { SectionField, SectionCard } from '@/components/section-card'
import {
  SYNC_DIRECTIONS,
  SYNC_TRIGGERS,
  syncSettings,
} from '../data/connectors'

/**
 * `Select` and `Switch` are controlled components, so unlike the company
 * profile form they go through `Controller` rather than `register`.
 */
const syncSettingsSchema = z.object({
  trigger: z.enum(SYNC_TRIGGERS),
  direction: z.enum(SYNC_DIRECTIONS),
  autoRetry: z.boolean(),
})

type SyncSettingsValues = z.infer<typeof syncSettingsSchema>

export function SyncSettingsForm() {
  const [saved, setSaved] = useState(false)

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isDirty },
  } = useForm<SyncSettingsValues>({
    resolver: zodResolver(syncSettingsSchema),
    defaultValues: syncSettings,
  })

  // Nothing is pushed automatically on "Manual only", so there is nothing to
  // retry automatically either.
  const isManual = watch('trigger') === 'Manual only'

  return (
    <SectionCard
      className="h-full"
      title="Sync settings"
      description="When a hire is pushed to the HRIS, and which way the data flows."
      footer={
        <>
          {saved && !isDirty && (
            <span className="mr-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Check aria-hidden className="size-3.5" />
              Saved
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-[13px]"
            disabled={!isDirty}
            onClick={() => {
              reset(syncSettings)
              setSaved(false)
            }}
          >
            Reset
          </Button>
          <Button
            type="submit"
            form="sync-settings-form"
            size="sm"
            className="text-[13px]"
            disabled={!isDirty}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form
        id="sync-settings-form"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => {
          // TODO(api): PUT the connector config, then reset from the response.
          reset(values)
          setSaved(true)
        })}
      >
        <SectionField
          htmlFor="sync-trigger"
          label="Trigger"
          hint="Onboarding completion is safer — the record is final by then."
        >
          <Controller
            control={control}
            name="trigger"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  setSaved(false)
                }}
              >
                <SelectTrigger
                  id="sync-trigger"
                  size="sm"
                  className="w-full text-[13px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SYNC_TRIGGERS.map((trigger) => (
                    <SelectItem
                      key={trigger}
                      value={trigger}
                      className="text-[13px]"
                    >
                      {trigger}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </SectionField>

        <SectionField
          htmlFor="sync-direction"
          label="Direction"
          hint="Two-way lets the HRIS correct department and reporting line after day one."
        >
          <Controller
            control={control}
            name="direction"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  setSaved(false)
                }}
              >
                <SelectTrigger
                  id="sync-direction"
                  size="sm"
                  className="w-full text-[13px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SYNC_DIRECTIONS.map((direction) => (
                    <SelectItem
                      key={direction}
                      value={direction}
                      className="text-[13px]"
                    >
                      {direction}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </SectionField>

        <div className="flex items-start justify-between gap-4 rounded-lg border px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="sync-auto-retry" className="text-[13px]">
              Retry failures automatically
            </Label>
            <p className="pt-0.5 text-[11px] text-muted-foreground">
              Two more attempts before the record appears in the sync log.
            </p>
          </div>
          <Controller
            control={control}
            name="autoRetry"
            render={({ field }) => (
              <Switch
                id="sync-auto-retry"
                checked={field.value && !isManual}
                disabled={isManual}
                onCheckedChange={(checked) => {
                  field.onChange(checked)
                  setSaved(false)
                }}
              />
            )}
          />
        </div>
      </form>
    </SectionCard>
  )
}
