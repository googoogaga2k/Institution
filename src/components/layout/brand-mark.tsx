import { cn } from '@/lib/utils'
import stamp from './lik-stamp.svg'

export const BRAND_NAME = '力可天成'

export function BrandMark({ className }: { className?: string }) {
  return <img src={stamp} alt="" className={cn('shrink-0 brightness-0', className)} />
}
