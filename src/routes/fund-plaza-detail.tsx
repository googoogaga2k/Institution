import { overlaySize } from '@/components/layout/overlay-size'
import { FundPlatformTrend, TrendMetricSelector, PlatformMetricComparison, type FundTrendScope, type TrendMetric } from './fund-platform-trend'
import { useId, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import type { FundHolder } from '@/lib/creator-api'
import { FundHolderList } from './fund-holders'
import { Drawer, DrawerHeader } from '@/components/ui/drawer'
import { Layout, LayoutContent, LayoutFooter } from '@/components/ui/layout'
import { AddToCompare } from '@/components/compare-dock'
import { PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import type { PlazaFund } from '@/lib/peer-api'

export const ANT_HOLDERS_BASIS = '蚂蚁财富持有快照的披露人数，以每只基金的统计日为准。'
export const ANT_CONTENT_BASIS = '近 30 日关联该基金代码的蚂蚁财富达人内容及其采集阅读数。'
export const NAV_BASIS = '采用该基金最新已披露的单位净值和同一净值日的涨跌幅。'
export const RETURNS_BASIS = '采用最近一次采集的近一年收益与同类排名，同类排名按名次/同类基金数显示。'

const DETAIL_VIEWS = [{ value: 'platform', label: '平台数据' }, { value: 'creators', label: '持仓达人' }] as const
export type FundDetailView = (typeof DETAIL_VIEWS)[number]['value']

export function FundPlazaDetail({ fund, open, onOpenChange, view, onViewChange, holders, trendScope }: {
  trendScope: FundTrendScope
  holders: UseQueryResult<Record<string, FundHolder[]>, Error>
  view: FundDetailView; onViewChange: (view: FundDetailView) => void; fund: PlazaFund; open: boolean; onOpenChange: (open: boolean) => void
}) {
  const name = fund.name ?? fund.code
  const [metric, setMetric] = useState<TrendMetric>('holders')
  const panelId = useId()
  const subtitle = [fund.code, fund.company, fund.category, fund.isUs ? '本公司' : null].filter(Boolean).join(' · ')

  return (
    <Drawer hasScrim={false} isOpen={open} onOpenChange={onOpenChange} label={name + ' 基金明细'} width={overlaySize.drawer.detail}>
      <Layout padding={4} defaultHasDividers
        header={<DrawerHeader hasDivider title={name} subtitle={subtitle} onOpenChange={onOpenChange} />}
        content={<LayoutContent label="基金速览内容" role="region">
          <div className="flex flex-col gap-3 py-2">
            <ViewTabs value={view} items={DETAIL_VIEWS} onSelect={onViewChange} label="基金速览视图" panelId={panelId} />
            <ViewTabPanel id={panelId} value={view}>
            {view === 'platform' ? (
              <section className="space-y-4">
                <TrendMetricSelector value={metric} onChange={setMetric}/>
                <FundPlatformTrend expanded code={fund.code} metric={metric} {...trendScope}/>
                <PlatformMetricComparison code={fund.code} metric={metric} {...trendScope}/>
              </section>
            ) : (
              holders.isPending ? <Skeleton className="h-40 w-full"/> : holders.isError ?
                <PanelFeedback title="持仓达人加载失败" onRetry={() => void holders.refetch()}/> :
                <FundHolderList rows={holders.data[fund.code] ?? []} code={fund.code}/>
            )}
            </ViewTabPanel>
          </div>
        </LayoutContent>}
        footer={<LayoutFooter>
          <div className="flex flex-wrap items-center gap-3">
            <AddToCompare kind="fund" id={fund.code} name={name} sub={fund.code} />
          </div>
        </LayoutFooter>}
      />
    </Drawer>
  )
}
