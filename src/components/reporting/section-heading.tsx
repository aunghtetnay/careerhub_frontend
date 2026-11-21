import { cn } from '@/lib/utils'

/**
 * The label above a band of panels, and on an analytics screen it is load-
 * bearing rather than decorative.
 *
 * Two sections here answer different questions about the same dates — what
 * happened inside the window, versus how far the window's applicants got —
 * so the same event can legitimately appear in one and not the other. The
 * numbers cannot explain that themselves; the heading has to.
 */
export function SectionHeading({
  title,
  description,
  className,
}: {
  title: string
  description: string
  className?: string
}) {
  return (
    <div className={cn('pb-4', className)}>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      <p className="max-w-3xl pt-1 text-[13px] leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  )
}
