import type { ReactNode } from 'react'
import { FavoriteButton } from '@/components/favorite-button'
import { FundCompanyMark } from '@/components/fund-company-identity'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { cn } from '@/lib/utils'

export function EntityCell({
  primary,
  secondary,
  trailing,
  className,
  primaryClassName,
}: {
  primary: ReactNode
  secondary?: ReactNode
  trailing?: ReactNode
  className?: string
  primaryClassName?: string
}) {
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn('truncate text-sm font-medium group-hover/entity:text-primary', primaryClassName)}>
          {primary}
        </span>
        {trailing && <span className="shrink-0 text-xs text-primary">{trailing}</span>}
      </span>
      {secondary && <span className="tabular truncate text-xs text-ink-tertiary">{secondary}</span>}
    </span>
  )
}

export function FundCell({
  code,
  name,
  secondary,
  trailing,
  className,
  company,
  favorite = true,
}: {
  code: string
  name: string
  secondary?: ReactNode
  trailing?: ReactNode
  className?: string
  company?: string | null
  favorite?: boolean
}) {
  return (
    <div className={cn('flex min-w-0 items-center gap-1', className)}>
      <DetailLink
        to="/fund/$code"
        params={{ code }}
        className="group/entity flex min-w-0 max-w-[300px] flex-1 items-center gap-2 rounded-sm outline-offset-4"
      >
        {company && <FundCompanyMark name={company} />}
        <EntityCell primary={name} secondary={secondary} trailing={trailing} />
      </DetailLink>
      {favorite ? <FavoriteButton kind="fund" id={code} name={name} sub={code} /> : null}
    </div>
  )
}

export function ValueCell({
  value,
  note,
  tone,
  className,
}: {
  value: ReactNode
  note?: ReactNode
  tone?: string
  className?: string
}) {
  return (
    <span className={cn('tabular flex flex-col items-end text-right', className)}>
      <span className={cn('text-xs font-medium', tone)}>{value}</span>
      {note && <span className="text-xs text-ink-tertiary">{note}</span>}
    </span>
  )
}
