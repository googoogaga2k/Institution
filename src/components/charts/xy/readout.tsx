import type { ReactNode, RefObject } from 'react'
import { ChartTooltip } from '../chart-tooltip'

export function ChartReadout({
  open,
  id,
  anchorRef,
  x,
  y,
  value,
  label,
  wide,
  side = 'right',
  children,
}: {
  open: boolean
  id: string
  anchorRef: RefObject<HTMLElement | null>
  x: number
  y: number
  value?: string
  label?: string
  wide?: boolean
  side?: 'right' | 'top'
  children?: ReactNode
}) {
  const anchor = anchorRef.current
  const width = anchor?.clientWidth ?? 0
  const height = anchor?.clientHeight ?? 0
  return (
    <ChartTooltip
      id={id}
      anchorRef={anchorRef}
      open={open && width > 0 && height > 0}
      anchorPoint={{ x: x / Math.max(1, width), y: y / Math.max(1, height) }}
      side={side}
      sideOffset={9}
      delay={0}
      className={wide ? 'max-w-64' : 'max-w-40 text-center'}
      content={
        open ? (
          <output aria-live="off" className="block">
            {value && <span className="tabular block text-xs font-semibold">{value}</span>}
            {label && <span className="block truncate text-xs opacity-75">{label}</span>}
            {children}
          </output>
        ) : null
      }
    />
  )
}
