import { Tooltip, type TooltipProps } from '@/components/motion/tooltip'
import { cn } from '@/lib/utils'

export const chartTooltipSurface = 'rounded-md border-0 bg-foreground px-2.5 py-1.5 text-background shadow-sm'

/** 供持仓构成、热图和矩形树图共用的图表浮签。 */
export function ChartTooltip({ className, ...props }: TooltipProps) {
  return <Tooltip {...props} className={cn(chartTooltipSurface, className)} />
}
