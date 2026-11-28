import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import { PageContent } from '@/components/layout/app-shell'
import { Segmented } from '@/components/segmented'
import { Token } from '@/components/ui/badge'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { session } from '@/lib/session'
import {
  sentimentApi,
  sentimentKeys,
  sentimentViews,
  SENTIMENT_VIEW_COUNTS_FALLBACK,
} from '@/lib/sentiment-api'
import { SentimentOverview } from './sentiment-overview'
import { SentimentProduct } from './sentiment-product'
import { SentimentSector } from './sentiment-sector'
import { SentimentKol } from './sentiment-kol'

const SPANS = [{ value: 1, label: '今日' }, { value: 7, label: '近 7 天' }, { value: 30, label: '近 30 天' }]

export function Sentiment() {
  const search = useSearch({ from: '/_authenticated/sentiment' })
  const navigate = useNavigate({ from: '/sentiment' })
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const view = search.view ?? (search.fundCode ? 'product' : 'company')
  const sample = Boolean(search.sample)
  const span = search.span ?? 30

  const counts = useQuery({
    queryKey: sentimentKeys.viewCounts(account?.id, sample),
    queryFn: ({ signal }) => sentimentApi.viewCounts(sample, signal),
    enabled: Boolean(account),
    retry: false,
    staleTime: 60_000,
  })
  const viewCounts = counts.data ?? SENTIMENT_VIEW_COUNTS_FALLBACK
  const tabs = sentimentViews.map(item => ({
    ...item,
    endContent: item.value === 'product' ? viewCounts.product
      : item.value === 'sector' ? viewCounts.sector
      : item.value === 'creator' ? viewCounts.creator
      : undefined,
  }))

  return (
    <PageContent nav="/sentiment">
      <div className="flex flex-col gap-4 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pt-4 pb-2.5 sm:pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <ViewTabs
              variant="pill"
              overflow="wrap"
              items={tabs}
              label="舆情监测视图"
              panelId="sentiment-view"
              value={view}
              onSelect={next => void navigate({ search: { view: next, span: search.span, sample: search.sample } })}
            />
            {sample && <Token size="sm" color="orange" label="样例数据" />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/sentiment"
              search={{ view, sample: sample ? undefined : true }}
              className="text-xs font-medium text-primary hover:underline"
            >
              {sample ? '返回舆情监测' : '查看样例'}
            </Link>
            <Segmented
              label="舆情时间"
              value={span}
              options={SPANS}
              onChange={next => void navigate({
                search: old => ({ ...old, page: undefined, span: next === 30 ? undefined : next }),
                replace: true,
                resetScroll: false,
              })}
            />
          </div>
        </div>
        <ViewTabPanel id="sentiment-view" value={view} className="min-w-0">
          {view === 'company' && <SentimentOverview sample={sample} />}
          {view === 'product' && <SentimentProduct sample={sample} />}
          {view === 'sector' && <SentimentSector sample={sample} />}
          {view === 'creator' && <SentimentKol sample={sample} />}
        </ViewTabPanel>
      </div>
    </PageContent>
  )
}
