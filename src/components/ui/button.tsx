import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { Slot } from 'radix-ui'
import * as React from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.985] [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/92 hover:shadow-sm',
        primary:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/92 hover:shadow-sm',
        secondary:
          'border border-border bg-card text-foreground shadow-2xs hover:bg-surface-hover hover:border-foreground/15',
        outline:
          'border border-border bg-transparent text-foreground hover:bg-surface-hover hover:border-foreground/15',
        ghost:
          'text-ink-secondary hover:bg-surface-hover hover:text-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        xs: 'h-7 rounded-md px-2 text-xs',
        sm: 'h-8 rounded-md px-2.5 text-xs',
        md: 'h-9 px-3.5 text-sm',
        default: 'h-9 px-3.5 text-sm',
        lg: 'h-10 rounded-lg px-4 text-sm',
        icon: 'size-9',
        'icon-sm': 'size-8 rounded-md',
        'icon-xs': 'size-7 rounded-md',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
)

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  label?: React.ReactNode
  icon?: React.ReactNode
  endContent?: React.ReactNode
  isIconOnly?: boolean
  isDisabled?: boolean
  disabled?: boolean
  isLoading?: boolean
}

export function Button({
  className,
  variant = 'default',
  size = 'md',
  asChild = false,
  label,
  icon,
  endContent,
  isIconOnly = false,
  children,
  isDisabled,
  disabled,
  isLoading,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  const blocked = Boolean(disabled || isDisabled || isLoading)
  const content = isIconOnly ? null : (children ?? label)
  const resolvedSize = isIconOnly ? (size === 'xs' ? 'icon-xs' : size === 'sm' ? 'icon-sm' : 'icon') : size

  return (
    <Comp
      type={asChild ? undefined : type}
      data-slot="button"
      aria-label={props['aria-label'] ?? (isIconOnly && typeof label === 'string' ? label : undefined)}
      title={props.title ?? (isIconOnly && typeof label === 'string' ? label : undefined)}
      disabled={asChild ? undefined : blocked}
      aria-disabled={blocked || undefined}
      className={cn(buttonVariants({ variant, size: resolvedSize }), className)}
      {...props}
    >
      {asChild ? (
        children ?? label
      ) : (
        <>
          {isLoading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : icon}
          {content}
          {endContent}
        </>
      )}
    </Comp>
  )
}

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'>,
    VariantProps<typeof buttonVariants> {
  label: string
  icon: React.ReactNode
  isDisabled?: boolean
  disabled?: boolean
}

export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'sm',
  className,
  isDisabled,
  disabled,
  type = 'button',
  ...props
}: IconButtonProps) {
  const iconSize = size === 'xs' ? 'icon-xs' : size === 'sm' ? 'icon-sm' : 'icon'
  return (
    <button
      type={type}
      aria-label={label}
      title={props.title ?? label}
      disabled={Boolean(disabled || isDisabled)}
      data-slot="icon-button"
      className={cn(buttonVariants({ variant, size: iconSize }), className)}
      {...props}
    >
      {icon}
    </button>
  )
}

export { buttonVariants }
