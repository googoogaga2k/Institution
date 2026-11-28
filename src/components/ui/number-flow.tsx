import NumberFlow, { type NumberFlowProps } from '@number-flow/react'
import { useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix,
  suffix,
  className,
  format,
  ...props
}: Omit<NumberFlowProps, 'value'> & {
  value: number
  decimals?: number
}) {
  const reduced = useReducedMotion()
  const safeValue = Number.isFinite(value) ? value : 0

  return (
    <NumberFlow
      value={safeValue}
      locales="zh-CN"
      animated={!reduced}
      prefix={prefix}
      suffix={suffix}
      format={
        format ?? {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping: true,
        }
      }
      className={cn('tabular inline-block font-semibold tracking-tight', className)}
      {...props}
    />
  )
}
