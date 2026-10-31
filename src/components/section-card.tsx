import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'

/**
 * Frame for a titled panel on a non-grid screen — settings sections, dashboard
 * panels, connector lists. It plays the role `components/data-table/` plays for
 * the grids: one frame, many consumers.
 *
 * Started life in the settings feature; promoted here when the dashboard became
 * the second consumer.
 */

type SectionCardProps = {
  title: string
  /** `ReactNode`, not `string`: a few sections append an inline quota or
   * status note that needs its own colour. Plain strings still work. */
  description?: ReactNode
  /** Right-aligned control in the header, e.g. "Invite member" or a link out. */
  action?: ReactNode
  /** Action row under the body, e.g. Save / Reset, or a summary line. */
  footer?: ReactNode
  children: ReactNode
  /** Set to `p-0` when the body is an edge-to-edge table or list. */
  contentClassName?: string
  className?: string
}

export function SectionCard({
  title,
  description,
  action,
  footer,
  children,
  contentClassName,
  className,
}: SectionCardProps) {
  return (
    <Card className={cn('gap-0 py-0', className)}>
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3.5">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          {description && (
            <p className="pt-0.5 text-[11px] text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action && (
          <div className="flex shrink-0 items-center gap-2">{action}</div>
        )}
      </div>

      <div className={cn('p-4', contentClassName)}>{children}</div>

      {footer && (
        <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
          {footer}
        </div>
      )}
    </Card>
  )
}

type SectionFieldProps = {
  /** Must match the `id` of the control passed as children. */
  htmlFor: string
  label: string
  /** Static help text, shown when there is no error to show instead. */
  hint?: string
  error?: string
  children: ReactNode
  className?: string
  /** Renders a `*` beside the label. Visual only — the schema is the
   * enforcement, this just stops a form looking uniformly optional. */
  required?: boolean
}

/** Label + control + one line of help, which the error replaces when present. */
export function SectionField({
  htmlFor,
  label,
  hint,
  error,
  required,
  children,
  className,
}: SectionFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-[13px]">
        {label}
        {/* Marks the field, and tells a screen reader the same thing the
            asterisk tells a sighted user. */}
        {required ? (
          <span className="text-destructive" aria-hidden>
            {' '}
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </Label>
      {children}
      {/* A validation message is the one thing on a form someone has to read
          carefully, and it was the smallest, lowest-contrast text on screen.
          A size up, with weight, and `role="alert"` so it is announced. */}
      {error ? (
        <p role="alert" className="text-[12px] font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
