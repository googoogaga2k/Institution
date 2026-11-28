import { useQuery } from '@tanstack/react-query'
import { Link, useSearch } from '@tanstack/react-router'
import { CompareDock } from '@/components/compare-dock'
import { PageContent } from '@/components/layout/app-shell'
import { PageHeading } from '@/components/layout/data-page'
import { Skeleton } from '@/components/page-skeleton'
import { InfoTip } from '@/components/ui/tooltip'
import { channelQueries } from '@/lib/channel-api'
import { EMPTY, num } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { productQueries } from '@/lib/product-api'
import { FundLeaderboards } from './fund-leaderboards'
import { FundPlaza } from './fund-plaza'
import { PeerMatrixPanel } from './peer-matrix-panel'

const ownScope = { self: true, sort: 'antHolders:desc', pageNum: 1 }

export function Peers() {
  const search = useSearch({ from: '/_authenticated/peers' })
  const own = useQuery({
    queryKey: peerKeys.plaza(ownScope),
    queryFn: ({ signal }) => peerApi.plaza(ownScope, signal),
    staleTime: 60_000,
  })
  const boards = useQuery(channelQueries.boards())
  const ownName = own.data?.companyCount === 1 ? own.data.rows.find(fund => fund.isUs)?.company : undefined
  const products = useQuery(productQueries.products({ span: 30 }))
  const period = products.data
  const rows = period?.rows
  const net = numeric(period?.net)
  const netMagnitude = net == null ? null : Math.abs(net)
  const netInTenThousands = netMagnitude != null && netMagnitude >= 10_000
  const netLabel = net != null && net < 0 ? '达人净卖出额' : '达人净买入额'
  const netValue = num(
    netInTenThousands ? netMagnitude / 10_000 : netMagnitude,
    netInTenThousands || (netMagnitude != null && !Number.isInteger(netMagnitude)) ? 2 : 0,
  )
  const stats = [
    {
      label: '达人持仓产品',
      value: num(period?.anchorDate && rows ? rows.filter(row => Number(row.holders) > 0).length : null, 0),
      unit: '只',
      basis: '机构授权份额中，在观察窗口内有达人持仓快照的产品份额数',
    },
    {
      label: '净流入产品',
      value: num(period?.anchorDate && rows ? rows.filter(row => row.net != null && Number(row.net) > 0).length : null, 0),
      unit: '只',
      basis: '近 30 日已确认的达人净买入金额大于零的机构授权份额数',
    },
  ]

  return (
    <PageContent nav="/peers">
      <div className="flex w-full min-w-0 flex-col gap-5 pb-10">
        <PageHeading
          title="基金与同业"
          actions={
            <Link
              to="/fund-compare"
              search={{ platform: search.platform }}
              className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:text-primary"
            >
              经营对比
            </Link>
          }
        />

        <section aria-label="核心经营与渠道榜单" className="grid min-w-0 gap-4 lg:grid-cols-12">
          <article className="relative flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-xl border border-border bg-linear-to-br from-primary/[0.04] via-card to-card p-4 shadow-xs lg:col-span-4 sm:p-5">
            {/* 底图：右上柔光 + 点阵网格，向右上淡出，不干扰数据 */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute -top-20 -right-16 size-56 rounded-full bg-primary/[0.08] blur-3xl" />
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: 'radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--foreground) 10%, transparent) 1px, transparent 0)',
                  backgroundSize: '13px 13px',
                  maskImage: 'radial-gradient(ellipse 90% 90% at 100% 0%, black 0%, transparent 72%)',
                }}
              />
            </div>
            <div className="relative">
              <h2 className="text-sm font-semibold text-foreground">本公司近 30 日达人交易与持仓</h2>
              <p className="mt-0.5 text-xs text-ink-tertiary">
                {period?.from && period?.anchorDate ? `${period.from} 至 ${period.anchorDate}` : '当前授权产品观察周期'}
              </p>
            </div>
            <dl className="relative grid grid-cols-2 gap-3 border-t border-border pt-3">
              {stats.map(stat => (
                <div key={stat.label} title={stat.basis} className="min-w-0">
                  <dt className="text-xs text-ink-secondary">{stat.label}</dt>
                  <dd className="tabular mt-1 text-lg font-bold text-foreground">
                    {products.isPending ? (
                      <Skeleton className="h-6 w-12" />
                    ) : (
                      <>
                        {stat.value}
                        {stat.value !== EMPTY && <small className="ml-1 text-xs font-normal text-ink-tertiary">{stat.unit}</small>}
                      </>
                    )}
                  </dd>
                </div>
              ))}
              <div className="col-span-2 border-t border-border pt-2.5">
                <dt className="flex items-center gap-1 text-xs text-ink-secondary">
                  {netLabel}
                  <InfoTip
                    size="xsm"
                    label="达人净交易额口径"
                    content="统计近 30 日机构授权产品份额的已确认交易。买入和卖出总额的差额，按交易方向显示为净买入额或净卖出额。"
                  />
                </dt>
                <dd
                  className={
                    'tabular mt-1 text-xl font-bold ' +
                    (net == null ? 'text-foreground' : net >= 0 ? 'text-positive' : 'text-negative')
                  }
                >
                  {products.isPending ? (
                    <Skeleton className="h-7 w-20" />
                  ) : (
                    <>
                      {netValue}
                      {netValue !== EMPTY && (
                        <small className="ml-1 text-xs font-normal text-ink-tertiary">
                          {netInTenThousands ? '万元' : '元'}
                        </small>
                      )}
                    </>
                  )}
                </dd>
              </div>
            </dl>
            {(own.isError || products.isError) && (
              <button
                type="button"
                onClick={() => {
                  if (own.isError) void own.refetch()
                  if (products.isError) void products.refetch()
                }}
                className="relative self-start text-xs text-primary hover:underline"
              >
                重新加载基金统计
              </button>
            )}
          </article>
          <FundLeaderboards boards={boards} />
        </section>

        <PeerMatrixPanel />
        <FundPlaza ownName={ownName ?? undefined} companies={own.data?.companies} />
        <CompareDock inline />
      </div>
    </PageContent>
  )
}
