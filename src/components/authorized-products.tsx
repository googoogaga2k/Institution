import { Activity, BriefcaseBusiness, Layers3, Search } from 'lucide-react'
import { useState } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { FundCell } from '@/components/entity-cell'
import { DialogMetricStrip, MetricCard } from '@/components/metric-strip'
import { Pagination } from '@/components/ui/pagination'
import { EMPTY, num, signed, tone } from '@/lib/format'
import type { Products } from '@/lib/product-api'

const pageSize = 10
const sorts = [
  { key: 'tradeCount', label: '确认买卖笔数' },
  { key: 'channelHolders', label: '渠道持有人' },
  { key: 'holders', label: '持仓达人' },
  { key: 'net', label: '净买入金额' },
] as const
type Sort = (typeof sorts)[number]['key']
const metricLabel = 'block pb-1 text-xs text-muted-foreground md:hidden'

export function AuthorizedProducts({ data }: { data: Products }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<Sort>('tradeCount')
  const rows = data.rows
  const productCount = rows.every(r => r.productId) ? new Set(rows.map(r => r.productId)).size : null
  const query = search.trim().toLowerCase()
  const matches = rows
    .filter(r => [r.name, r.shareName, r.code].some(v => v?.toLowerCase().includes(query)))
    .sort((a, b) => {
      const av = a[sort]
      const bv = b[sort]
      if (av == null && bv != null) return 1
      if (av != null && bv == null) return -1
      return Number(bv) - Number(av) || a.code.localeCompare(b.code)
    })
  const pages = Math.ceil(matches.length / pageSize)
  const current = Math.min(page, pages || 1)
  return (
    <section className="flex min-h-0 flex-col gap-4 md:max-h-[calc(72dvh-2.5rem)] [&>header]:shrink-0 [&>footer]:shrink-0 [&>section]:shrink-0">
      <DialogMetricStrip label="本公司基金经营指标">
        <MetricCard icon={<BriefcaseBusiness />} label="授权产品（只）" value={num(productCount, 0)} />
        <MetricCard icon={<Layers3 />} label="授权份额（个）" value={num(rows.length, 0)} />
        <MetricCard
          icon={<Activity />}
          label={`近 ${data.span} 天有交易份额`}
          value={num(rows.filter(r => r.tradeCount > 0).length, 0)}
        />
      </DialogMetricStrip>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 focus-within:border-primary sm:max-w-sm">
          <Search aria-hidden className="size-4 text-muted-foreground" />
          <input
            type="search"
            aria-label="搜索本公司基金"
            placeholder="基金名称或份额代码"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            value={search}
            onChange={e => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          排序
          <select
            aria-label="产品排序"
            value={sort}
            className="rounded-lg border border-border bg-card px-2.5 py-2 text-sm text-foreground"
            onChange={e => {
              setSort(e.target.value as Sort)
              setPage(1)
            }}
          >
            {sorts.map(s => (
              <option key={s.key} value={s.key}>
                {s.label}优先
              </option>
            ))}
          </select>
        </label>
      </header>
      {matches.length ? (
        <section aria-label="份额经营明细" className="min-h-0 md:shrink! md:overflow-auto">
          <table className="block w-full text-sm md:table">
            <caption className="sr-only">按基金份额展示渠道持有人、持仓达人及区间交易</caption>
            <thead className="hidden bg-muted text-xs text-muted-foreground md:sticky md:top-0 md:z-10 md:table-header-group">
              <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:text-right [&>th]:font-medium">
                <th scope="col" className="text-left!">
                  基金 / 份额代码
                </th>
                <th scope="col">蚂蚁渠道持有人</th>
                <th scope="col">持仓达人</th>
                <th scope="col">确认买卖（笔）</th>
                <th scope="col">净买入（元）</th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {matches.slice((current - 1) * pageSize, current * pageSize).map(r => {
                const net = r.net == null ? null : Number(r.net)
                return (
                  <tr
                    key={r.code}
                    className="grid grid-cols-2 gap-y-3 border-b border-border py-3 tabular-nums hover:bg-surface-hover md:table-row [&>td]:px-3 md:[&>td]:py-2.5 md:[&>td]:text-right"
                  >
                    <td className="col-span-2 text-left!">
                      <FundCell
                        code={r.code}
                        name={r.shareName || r.name || r.code}
                        secondary={r.code}
                        className="[&>a]:max-w-none"
                      />
                    </td>
                    <td>
                      <small className={metricLabel}>蚂蚁渠道持有人</small>
                      {num(r.channelHolders, 0)}
                      {r.channelHolders != null && r.holderDate && (
                        <small className="block text-xs text-muted-foreground">{r.holderDate}</small>
                      )}
                    </td>
                    <td>
                      <small className={metricLabel}>持仓达人</small>
                      {num(r.holders, 0)}
                    </td>
                    <td>
                      <small className={metricLabel}>确认买卖（笔）</small>
                      {num(r.tradeCount, 0)}
                    </td>
                    <td className={tone(net)}>
                      <small className={metricLabel}>净买入（元）</small>
                      {net == null ? EMPTY : signed(net)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      ) : (
        <DataPlaceholder title={query ? '没有匹配的份额' : '暂无授权产品'} />
      )}
      <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>{matches.length ? `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, matches.length)} / ${matches.length} 个份额` : '0 个份额'}</p>
        {pages > 1 && <Pagination variant="compact" size="sm" label="本公司基金分页" page={current} totalPages={pages} onChange={setPage} />}
      </footer>
    </section>
  )
}
