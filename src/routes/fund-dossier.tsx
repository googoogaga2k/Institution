import { useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { PageContent } from '@/components/layout/app-shell'
import { marketFundList, useBreadcrumbParents, type Breadcrumb } from '@/components/layout/breadcrumbs'
import { dataTableLink } from '@/components/layout/data-page'
import { CollectedDataPanel } from '@/components/collected-data-panel'
import { PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ApiError } from '@/lib/api'
import { productQueries } from '@/lib/product-api'
import { session } from '@/lib/session'
import { FundWorkbench } from './fund-workbench'

const ownFundParents: Breadcrumb[] = [{ label: '基金与同业', href: '/peers', nav: '/peers' }]

export function FundPage() {
  const { code } = useParams({ from: '/_authenticated/fund/$code/' })
  const fund = useQuery(productQueries.detail(code))
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const own = account?.productCodes?.includes(code) === true
  const parents = useBreadcrumbParents(own ? ownFundParents : marketFundList)
  if (fund.data) return <FundWorkbench key={code} detail={fund.data} parents={parents}/>
  const missing = fund.error instanceof ApiError && fund.error.status === 404
  return <PageContent nav={parents[0]?.nav ?? '/peers'} title="基金详情" parents={parents}>
    {fund.isError ? <>
      <PanelFeedback title={missing ? '基金 ' + code + ' 暂无市场档案' : '基金详情加载失败'}
        action={own ? { to: '/peers', label: '返回基金与同业' } : { to: '/peers', label: '返回基金与同业' }}
        onRetry={missing ? undefined : () => void fund.refetch()}/>
      {own && <Link to="/account" search={{create: true, fund: code}} className={dataTableLink}>为此份额发起需求</Link>}
    </> : <Skeleton className="mt-6 h-72 w-full" aria-label="正在读取基金详情"/>}
    {fund.isError && <CollectedDataPanel key={code} resource="funds" subject={code} />}
  </PageContent>
}
