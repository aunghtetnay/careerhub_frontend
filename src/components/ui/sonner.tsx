import { Toaster as Sonner } from 'sonner'

/**
 * App-wide toast host. Mounted once in `main.tsx`.
 *
 * Added for stage moves: changing a candidate's stage is a write with no
 * confirmation and no way back, and in the grid — which is filtered by a
 * stage tab — the row simply vanishes, which reads as "deleted" or "nothing
 * happened". A toast says what happened and offers Undo.
 *
 * `theme="system"` rather than a stored preference: the app has no theme
 * toggle, so the OS setting is the only signal there is.
 */
export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: 'text-[13px]',
          description: 'text-[12px]',
        },
      }}
    />
  )
}
