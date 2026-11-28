import { useMemo, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { InfoTip } from '@/components/ui/tooltip'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { plazaPanel } from '@/components/layout/plaza'
import { Segmented } from '@/components/segmented'
import { Skeleton } from '@/components/page-skeleton'
import { EMPTY, num, pct, tradeYuan } from '@/lib/format'
import { peerApi, peerKeys, type MatrixRow } from '@/lib/peer-api'
import { INFLOW, OUTFLOW } from '@/lib/tone'
import { cn } from '@/lib/utils'

type AxisSpec = {
  label: string
  bands: readonly { label: string; match: (val: number) => boolean }[]
  extract: (row: MatrixRow) => number | null
  format: (val: number | null) => string
}

const AUM_AXIS: AxisSpec = {
  label: '基金规模',
  bands: [
    { label: '≥100亿', match: v => v >= 1e10 },
    { label: '30–100亿', match: v => v >= 3e9 && v < 1e10 },
    { label: '10–30亿', match: v => v >= 1e9 && v < 3e9 },
    { label: '2–10亿', match: v => v >= 2e8 && v < 1e9 },
    { label: '<2亿', match: v => v < 2e8 },
  ],
  extract: row => (row.aumYuan == null ? null : Number(row.aumYuan)),
  format: v => (v == null ? EMPTY : `${num(v / 1e8, 2)} 亿`),
}

const NET_AXIS: AxisSpec = {
  label: '近30日达人净买入',
  bands: [
    { label: '<-5万', match: v => v < -50_000 },
    { label: '-5万~0', match: v => v >= -50_000 && v < 0 },
    { label: '0~1万', match: v => v >= 0 && v < 10_000 },
    { label: '1~10万', match: v => v >= 10_000 && v < 100_000 },
    { label: '≥10万', match: v => v >= 100_000 },
  ],
  extract: row => (row.net30 == null ? null : Number(row.net30)),
  format: v => (v == null ? EMPTY : (v > 0 ? '+' : '') + tradeYuan(v)),
}

const HOLDERS_AXIS: AxisSpec = {
  label: '披露持有人数',
  bands: [
    { label: '≥100万', match: v => v >= 1_000_000 },
    { label: '30–100万', match: v => v >= 300_000 && v < 1_000_000 },
    { label: '10–30万', match: v => v >= 100_000 && v < 300_000 },
    { label: '1–10万', match: v => v >= 10_000 && v < 100_000 },
    { label: '<1万', match: v => v < 10_000 },
  ],
  extract: row => (row.holders == null ? null : Number(row.holders)),
  format: v => (v == null ? EMPTY : v >= 10_000 ? `${num(v / 10_000, 1)} 万` : `${num(v, 0)} 人`),
}

const RETURN_AXIS: AxisSpec = {
  label: '近一年收益率',
  bands: [
    { label: '<-10%', match: v => v < -10 },
    { label: '-10%~0%', match: v => v >= -10 && v < 0 },
    { label: '0%~10%', match: v => v >= 0 && v < 10 },
    { label: '10%~25%', match: v => v >= 10 && v < 25 },
    { label: '≥25%', match: v => v >= 25 },
  ],
  extract: row => (row.return1y == null ? null : Number(row.return1y)),
  format: v => pct(v),
}

type MatrixMode = 'holdersReturn' | 'aumNet'

const MODES: Record<MatrixMode, { label: string; yAxis: AxisSpec; xAxis: AxisSpec }> = {
  holdersReturn: { label: '持有人 × 近一年收益', yAxis: HOLDERS_AXIS, xAxis: RETURN_AXIS },
  aumNet: { label: '规模 × 达人净买入', yAxis: AUM_AXIS, xAxis: NET_AXIS },
}

function bandIndex(bands: AxisSpec['bands'], value: number): number {
  const found = bands.findIndex(b => b.match(value))
  return found >= 0 ? found : bands.length - 1
}

/**
 * 飞瓜式 5×5 二维交叉定位矩阵：左矩阵密度定位 + 右侧联动指标摘要与明细列表。
 * 所有格子计数均由后端 /peers/matrix 真实披露记录实时计算，零编造指标。
 */
export function PeerMatrixPanel() {
  const [mode, setMode] = useState<MatrixMode>('holdersReturn')
  const [focusedCell, setFocusedCell] = useState<string | null>(null)
  const [selectedCell, setSelectedCell] = useState<string | null>(null)
  const query = useQuery({
    queryKey: peerKeys.matrix({ span: 30 }),
    queryFn: ({ signal }) => peerApi.matrix({ span: 30 }, signal),
    staleTime: 60_000,
  })

  const { yAxis, xAxis } = MODES[mode]

  const computed = useMemo(() => {
    const rawRows = query.data?.rows ?? []
    const grid: MatrixRow[][][] = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => []))
    let validCount = 0
    let maxCellCount = 0
    let busiestCell: string | null = null

    for (const row of rawRows) {
      const yVal = yAxis.extract(row)
      const xVal = xAxis.extract(row)
      if (yVal == null || !Number.isFinite(yVal) || xVal == null || !Number.isFinite(xVal)) continue
      const rIdx = bandIndex(yAxis.bands, yVal)
      const cIdx = bandIndex(xAxis.bands, xVal)
      grid[rIdx][cIdx].push(row)
      validCount++
    }

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const len = grid[r][c].length
        if (len > maxCellCount) {
          maxCellCount = len
          busiestCell = `${r}-${c}`
        }
      }
    }

    return { grid, validCount, maxCellCount, busiestCell }
  }, [query.data, yAxis, xAxis])

  const activeKey = selectedCell && computed.grid[Number(selectedCell.split('-')[0])]?.[Number(selectedCell.split('-')[1])]
    ? selectedCell
    : computed.busiestCell
  const [activeR, activeC] = activeKey ? activeKey.split('-').map(Number) : [0, 0]
  const activeRows = activeKey ? (computed.grid[activeR]?.[activeC] ?? []) : []
  const ownInCell = activeRows.filter(row => row.isUs).length

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
    let nextRow = row
    let nextCol = col
    switch (event.key) {
      case 'ArrowRight': nextCol = Math.min(4, col + 1); break
      case 'ArrowLeft': nextCol = Math.max(0, col - 1); break
      case 'ArrowDown': nextRow = Math.min(4, row + 1); break
      case 'ArrowUp': nextRow = Math.max(0, row - 1); break
      case 'Home': nextCol = 0; break
      case 'End': nextCol = 4; break
      default: return
    }
    event.preventDefault()
    const grid = event.currentTarget.closest('[role="grid"]')
    grid?.querySelector<HTMLButtonElement>(`[data-cell="${nextRow}-${nextCol}"]`)?.focus()
  }

  return (
    <section aria-label="本司基金与同业二维分布矩阵" className={cn(plazaPanel, 'p-4 sm:p-5')}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <h2 className="panel-title-art">生态分布 · 二维交叉矩阵</h2>
          <InfoTip
            size="xsm"
            label="二维交叉矩阵说明"
            content="仅统计两项指标均已公开披露的样本份额。点击任意区间格，右侧即时联动展示该区间内的本公司与同业产品明细。"
          />
          {query.data?.anchorDate && <small className="tabular text-xs text-ink-tertiary">截至 {query.data.anchorDate}</small>}
        </div>
        <Segmented
          label="矩阵交叉维度"
          value={mode}
          options={[
            { value: 'holdersReturn', label: MODES.holdersReturn.label },
            { value: 'aumNet', label: MODES.aumNet.label },
          ]}
          onChange={next => {
            setMode(next)
            setFocusedCell(null)
            setSelectedCell(null)
          }}
        />
      </header>

      {query.isError ? (
        <PanelFeedback title="同业交叉矩阵加载失败" onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : computed.validCount === 0 ? (
        <DataPlaceholder size="compact" title={`当前样本暂无同时披露「${yAxis.label}」与「${xAxis.label}」的产品`} />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* 左侧 5×5 二维区间矩阵 */}
          <div className="min-w-0 overflow-x-auto">
            <div className="min-w-[30rem]">
              <div className="mb-1.5 flex items-center justify-between text-xs text-ink-tertiary">
                <span>纵轴：{yAxis.label}</span>
                <span className="inline-flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <i className="size-2 rounded-full bg-primary" aria-hidden="true" /> 含本公司产品
                  </span>
                  <span className="tabular">双维披露样本 {computed.validCount} 只</span>
                </span>
              </div>
              <div role="grid" aria-label={`${yAxis.label}与${xAxis.label}交叉矩阵`} className="grid grid-cols-[5.25rem_repeat(5,minmax(0,1fr))] gap-1.5">
                {yAxis.bands.map((yBand, rIdx) => (
                  <div key={yBand.label} role="row" className="contents">
                    <div role="rowheader" className="flex items-center justify-end pr-2 text-right text-xs font-medium text-foreground/72 tabular">
                      {yBand.label}
                    </div>
                    {xAxis.bands.map((xBand, cIdx) => {
                      const key = `${rIdx}-${cIdx}`
                      const cellRows = computed.grid[rIdx][cIdx]
                      const count = cellRows.length
                      const hasOwn = cellRows.some(item => item.isUs)
                      const selected = activeKey === key
                      const ratio = computed.maxCellCount > 0 ? count / computed.maxCellCount : 0
                      const mixPct = count === 0 ? 0 : Math.round(4 + ratio * 14)
                      return (
                        <div key={key} role="gridcell">
                          <button
                            type="button"
                            data-cell={key}
                            tabIndex={(focusedCell ?? activeKey) === key ? 0 : -1}
                            onFocus={() => setFocusedCell(key)}
                            onKeyDown={event => moveFocus(event, rIdx, cIdx)}
                            aria-pressed={selected}
                            aria-label={`${yAxis.label} ${yBand.label}，${xAxis.label} ${xBand.label}：共 ${count} 只${hasOwn ? '，含本公司产品' : ''}`}
                            onClick={() => setSelectedCell(key)}
                            style={count > 0 ? { backgroundColor: `color-mix(in oklab, var(--chart-1) ${mixPct}%, var(--card))` } : undefined}
                            className={cn(
                              'relative flex min-h-[3.25rem] w-full flex-col items-center justify-center rounded-md border border-border px-1.5 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                              count === 0 ? 'bg-muted/40 text-ink-tertiary hover:border-foreground/20' : 'text-foreground hover:border-primary/50',
                              selected && 'outline-2 -outline-offset-2 outline-primary',
                            )}
                          >
                            {hasOwn && (
                              <span
                                title="含本公司产品"
                                aria-hidden="true"
                                className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                              />
                            )}
                            <strong className={cn('figure text-sm font-bold', count === 0 && 'font-normal text-ink-tertiary')}>
                              {count}
                            </strong>
                            <span className="text-[11px] text-ink-tertiary">只</span>
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ))}
                <div aria-hidden="true" />
                {xAxis.bands.map(xBand => (
                  <div key={xBand.label} className="pt-1 text-center text-xs font-medium text-foreground/72 tabular">
                    {xBand.label}
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-center text-xs text-ink-tertiary">横轴：{xAxis.label}</p>
            </div>
          </div>

          {/* 右侧联动区间摘要与产品明细 */}
          <aside aria-label="选中矩阵区间明细" className="min-w-0 rounded-lg border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted px-3.5 py-2.5">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-foreground">
                  {yAxis.bands[activeR]?.label} × {xAxis.bands[activeC]?.label}
                </h3>
                <p className="text-[11px] text-ink-tertiary">
                  {yAxis.label} · {xAxis.label}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs tabular">
                <span className="font-semibold text-foreground">共 {activeRows.length} 只</span>
                {ownInCell > 0 && (
                  <span className="rounded border border-primary/25 bg-primary/8 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                    本司 {ownInCell} 只
                  </span>
                )}
              </div>
            </header>
            {activeRows.length === 0 ? (
              <div className="p-4">
                <DataPlaceholder size="compact" title="该交叉区间暂无产品落入" />
              </div>
            ) : (
              <ul className="max-h-64 divide-y divide-border overflow-y-auto overscroll-contain px-3.5">
                {activeRows
                  .toSorted((a, b) => Number(b.isUs) - Number(a.isUs) || (yAxis.extract(b) ?? 0) - (yAxis.extract(a) ?? 0))
                  .map(item => {
                    const xVal = xAxis.extract(item)
                    const yVal = yAxis.extract(item)
                    return (
                      <li key={item.code} className="flex min-h-[2.875rem] items-center justify-between gap-2 py-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <DetailLink to="/fund/$code" params={{ code: item.code }} className="truncate text-sm font-medium text-foreground hover:text-primary">
                              {item.name || item.code}
                            </DetailLink>
                            {item.isUs && (
                              <span className="shrink-0 rounded border border-primary/25 bg-primary/8 px-1 py-0.2 text-[10px] font-medium text-primary">
                                本司
                              </span>
                            )}
                          </div>
                          <span className="figure text-ink-tertiary">
                            {item.code}{item.owner ? ` · ${item.owner}` : ''}
                          </span>
                        </div>
                        <div className="shrink-0 text-right tabular">
                          <div className={cn('font-semibold', xVal != null && xVal > 0 ? INFLOW : xVal != null && xVal < 0 ? OUTFLOW : 'text-foreground')}>
                            {xAxis.format(xVal)}
                          </div>
                          <div className="text-ink-tertiary">{yAxis.format(yVal)}</div>
                        </div>
                      </li>
                    )
                  })}
              </ul>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
