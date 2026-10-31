import { Star } from 'lucide-react'

import { cn } from '@/lib/utils'

/** Five-star display, 0 meaning "not yet rated." Shared by the grid cell and
 * the candidate profile sheet so a rating never renders two different ways. */
export function Rating({ value }: { value: number }) {
  if (value === 0) {
    return <span className="text-muted-foreground">Not rated</span>
  }

  return (
    <span className="flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((step) => (
        <Star
          key={step}
          aria-hidden
          className={cn(
            'size-3.5',
            step <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30',
          )}
        />
      ))}
    </span>
  )
}
