import { useQuery } from '@tanstack/react-query'
import { StatusDot } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { EMPTY } from '@/lib/format'
import { metaApi } from '@/lib/meta-api'
import { cn } from '@/lib/utils'

export function Freshness() {
  const query = useQuery({
    queryKey: ['meta', 'freshness'],
    queryFn: ({ signal }) => metaApi.freshness(signal),
    staleTime: 60_000,
  })

  const dimensions = query.data?.dimensions ?? []
  const stale = dimensions.filter(item => !item.connected).length
  const anchor = query.data?.anchorDate ?? null

  const status = query.isError
    ? '更新状态读取失败'
    : query.isPending
      ? '正在读取更新状态'
      : dimensions.length === 0
        ? '暂无更新记录'
        : stale
          ? `${stale} 个维度暂无数据`
          : '数据可用'

  return (
    <Popover>
      <PopoverTrigger>
        <button
          type="button"
          aria-label={`数据新鲜度，${status}`}
          className="flex h-6 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs text-muted-foreground shadow-2xs transition-colors hover:text-foreground"
        >
          <StatusDot variant={query.isError || stale ? 'warning' : dimensions.length ? 'primary' : 'neutral'} />
          <span className="tabular">{anchor ? anchor.slice(5) : EMPTY}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[300px] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-xs font-medium">数据新鲜度</span>
          <span className="tabular text-xs text-muted-foreground">{anchor ? `数据日 ${anchor}` : status}</span>
        </div>
        <ul className="py-1">
          {dimensions.length === 0 ? (
            <li className="px-3 py-3 text-xs text-muted-foreground">新鲜度数据不可用</li>
          ) : (
            dimensions.map(item => (
              <li key={item.key} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <StatusDot variant={item.connected ? 'primary' : 'warning'} />
                  <span className={cn('truncate text-xs', item.connected ? 'text-foreground' : 'text-muted-foreground')}>
                    {item.label}
                  </span>
                </span>
                <span className="tabular shrink-0 text-xs text-muted-foreground">{item.latest ?? EMPTY}</span>
              </li>
            ))
          )}
        </ul>
        <footer className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          图表组件 ·{' '}
          <a
            href="https://www.tradingview.com/"
            target="_blank"
            rel="noreferrer"
            className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            TradingView Lightweight Charts
          </a>
        </footer>
      </PopoverContent>
    </Popover>
  )
}
