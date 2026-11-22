import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

/**
 * A password field with a show/hide toggle.
 *
 * Typing a password you cannot see, into a field that rejects it for rules
 * you also cannot check against, is how people end up locked out of an
 * account they chose the password for thirty seconds ago. Every password
 * field in the product uses this.
 *
 * `forwardRef` because react-hook-form's `register()` hands a ref down and
 * silently fails to focus or scroll to an invalid field without it.
 *
 * The toggle is a real `<button type="button">`, not an icon with a click
 * handler: it has to be reachable by keyboard, and inside a form a button
 * without an explicit type submits it — which on a login form means
 * pressing Enter after Tab logs you in instead of revealing the password.
 * It is `tabIndex={-1}` so tabbing out of the field goes to the next field
 * rather than to the eye, which is the order people actually move in.
 */
const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<'input'>, 'type'>
>(function PasswordInput({ className, ...props }, ref) {
  const [visible, setVisible] = React.useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <div className="relative">
      <Input
        {...props}
        ref={ref}
        type={visible ? 'text' : 'password'}
        // Room for the button, so a long password never runs underneath it.
        className={cn('pr-9', className)}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setVisible((shown) => !shown)}
        // The label says what the control *does*, not what it is — a
        // screen reader announcing "eye" tells nobody anything.
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </div>
  )
})

export { PasswordInput }
