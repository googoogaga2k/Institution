import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

const cardVariants = cva(
  'min-w-0 rounded-xl border border-border bg-card text-card-foreground transition-[border-color,box-shadow,background-color] duration-150',
  {
    variants: {
      variant: {
        default: 'shadow-xs',
        elevated: 'shadow-sm',
        muted: 'bg-surface-subtle shadow-none',
        flat: 'shadow-none',
      },
      padding: {
        0: 'p-0',
        2: 'p-2',
        3: 'p-3',
        4: 'p-4',
        5: 'p-5',
        6: 'p-6',
      },
    },
    defaultVariants: {
      variant: 'default',
      padding: 4,
    },
  },
)

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export function Card({ className, variant, padding, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant, padding }), className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-header" className={cn('flex flex-col gap-1', className)} {...props} />
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 data-slot="card-title" className={cn('text-sm font-semibold leading-snug text-foreground', className)} {...props} />
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="card-description" className={cn('text-xs text-ink-secondary', className)} {...props} />
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn('min-w-0', className)} {...props} />
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-footer" className={cn('flex items-center gap-2', className)} {...props} />
}

export function ClickableCard({
  className,
  padding = 4,
  children,
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { padding?: VariantProps<typeof cardVariants>['padding'] }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        cardVariants({ variant: 'default', padding }),
        'w-full cursor-pointer text-left hover:border-foreground/18 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-ring',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
