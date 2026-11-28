import { Toaster as SonnerToaster, toast } from 'sonner'

export { toast }

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'rounded-xl border border-border bg-popover text-popover-foreground shadow-lg font-sans text-sm',
          title: 'font-medium text-foreground',
          description: 'text-xs text-ink-secondary',
          actionButton: 'bg-primary text-primary-foreground rounded-md text-xs font-medium px-2.5 py-1',
          cancelButton: 'bg-muted text-foreground rounded-md text-xs font-medium px-2.5 py-1',
        },
      }}
    />
  )
}
