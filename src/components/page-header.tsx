import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  /** `ReactNode` so a header can append an inline quota note with its own
   * colour, same reasoning as `SectionCard`. Plain strings still work. */
  description?: ReactNode
  /** Buttons or filters aligned to the right on wide screens. */
  actions?: ReactNode
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
