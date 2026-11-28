import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function CreatorCardSurface({ className, ...props }: ComponentProps<'article'>) {
  return <article className={cn(
    '@container min-w-0 overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/25 focus-within:border-primary/40',
    className,
  )} {...props}/>
}
