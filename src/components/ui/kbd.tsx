import { cn } from '@/lib/utils'

const KEY_LABELS: Record<string, string> = {
  mod: '⌘',
  cmd: '⌘',
  ctrl: 'Ctrl',
  shift: '⇧',
  alt: '⌥',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  enter: '↵',
  escape: 'Esc',
  esc: 'Esc',
}

export function Kbd({
  keys,
  children,
  className,
}: {
  keys?: string
  children?: React.ReactNode
  className?: string
}) {
  const parts = keys
    ? keys.split('+').map(part => KEY_LABELS[part.trim().toLowerCase()] ?? part.trim().toUpperCase())
    : null

  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[11px] font-medium text-ink-secondary shadow-[0_1px_0_0_var(--border)] select-none',
        className,
      )}
    >
      {parts ? parts.join('') : children}
    </kbd>
  )
}
