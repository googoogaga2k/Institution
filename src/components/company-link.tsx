import { DetailLink } from '@/components/layout/breadcrumbs'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { cn } from '@/lib/utils'

/**
 * 公司名统一入口：公司页由 GET /companies/{owner} 兜底，
 * 不在库的公司进入后显示空态，这里不做前端白名单判断。
 */
export function CompanyLink({ owner, className }: { owner: string; className?: string }) {
  return (
    <DetailLink
      to="/company/$owner"
      params={{ owner }}
      className={cn('inline-flex max-w-full items-center gap-1.5 align-middle transition-colors hover:text-primary', className)}
      onClick={event => event.stopPropagation()}
    >
      <FundCompanyIdentity name={owner}/>
    </DetailLink>
  )
}
