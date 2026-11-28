import { Avatar as RadixAvatar } from 'radix-ui'
import { cn } from '@/lib/utils'

const sizeMap = {
  xs: 'size-6 text-[10px]',
  sm: 'size-7 text-xs',
  md: 'size-8 text-xs',
  lg: 'size-10 text-sm',
  xl: 'size-12 text-base',
} as const

export function Avatar({
  src,
  alt,
  name,
  initials,
  size = 'md',
  shape = 'circle',
  tooltip: _tooltip,
  className,
}: {
  src?: string | null
  alt?: string
  name?: string
  initials?: string
  size?: keyof typeof sizeMap | number
  shape?: 'circle' | 'rounded' | 'square'
  tooltip?: boolean
  className?: string
}) {
  void _tooltip
  const label = alt ?? name ?? ''
  const fallback = (initials ?? label.trim().slice(0, 2)).toUpperCase() || '?'
  const numericStyle =
    typeof size === 'number'
      ? { width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.28)) }
      : undefined
  const radiusCls = shape === 'square' ? 'rounded-md' : shape === 'rounded' ? 'rounded-xl' : 'rounded-full'

  return (
    <RadixAvatar.Root
      data-slot="avatar"
      style={numericStyle}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-muted font-medium text-foreground/80 select-none',
        radiusCls,
        typeof size === 'string' && sizeMap[size],
        className,
      )}
    >
      {src && (
        <RadixAvatar.Image
          src={src}
          alt={label}
          className="size-full object-cover"
        />
      )}
      <RadixAvatar.Fallback delayMs={src ? 200 : 0} className="flex size-full items-center justify-center bg-muted text-ink-secondary">
        {fallback}
      </RadixAvatar.Fallback>
    </RadixAvatar.Root>
  )
}
