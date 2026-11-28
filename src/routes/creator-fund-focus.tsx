import { ChevronRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { creatorApi, creatorKeys, type CreatorDetail, type Operation } from '@/lib/creator-api'
import { EMPTY, signed, tone } from '@/lib/format'
import { operationName } from '@/lib/fund-operations'
import { productQueries } from '@/lib/product-api'
import { amount, money } from './creator-home-overview'

export function isOperationInFund(row: Operation, code: string) {
  return row.fundCode === code || (row.type === 'convert' && row.targetFundCode === code)
}

export function CreatorFundFocus({ code, profile, recent, onOpenOperations }: {
  code: string
  profile: CreatorDetail
  recent: Operation[]
  onOpenOperations: () => void
}) {
  const holding = profile.holdings.find(row => row.fundCode === code)
  const positions = useQuery({
    queryKey: creatorKeys.fundHolders([code]),
    queryFn: ({ signal }) => creatorApi.fundHolders([code], signal),
    select: data => data[code]?.find(row => row.id === profile.id),
  })
  const position = positions.data
  const rows = recent.filter(row => isOperationInFund(row, code))
    .toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const observedName = holding?.fundName || rows.find(row => row.fundCode === code && row.fundName)?.fundName
    || rows.find(row => row.targetFundCode === code && row.targetFundName)?.targetFundName
  const fund = useQuery({ ...productQueries.detail(code), enabled: !observedName, select: data => data.dossier.name })
  const name = observedName || fund.data
  const holdingDate = holding?.date || profile.holdingDate
  const snapshot = position?.date || holdingDate
  const value = amount(position ? position.amount : holding?.amount)
  const profit = !position || (position.date === holdingDate && value === amount(holding?.amount))
    ? amount(holding?.holdProfit) : null

  return <section className="cp-fund-focus" aria-label="当前基金的持仓与足迹">
    <article className="cp-focus-position">
      <div className="cp-focus-name">
        <small>当前基金</small>
        <h2><DetailLink to="/fund/$code" params={{ code }}>{name || code}</DetailLink></h2>
        {name && <small className="figure">{code}</small>}
      </div>
      <dl className="cp-focus-amount">
        <div><dt>本基金持仓</dt>
          <dd className="figure">{money(value)}</dd>
        </div>
        {profit != null && <div><dt>持有收益</dt><dd className={'figure ' + tone(profit)}>{signed(profit)} 元</dd></div>}
      </dl>
      <p className="cp-subtitle">{position || holding ? snapshot && '快照 ' + snapshot
        : positions.isPending ? '正在读取持仓快照'
        : positions.isError ? <button type="button" className="cp-more" onClick={() => void positions.refetch()}>持仓读取失败，重试</button>
        : snapshot ? snapshot + ' 快照未见该份额' : '暂无已采集的持仓快照'}</p>
    </article>
    <article className="cp-focus-activity">
      <header className="cp-focus-heading">
        <h2>该基金近30天足迹</h2>
        <button type="button" className="cp-text-action" onClick={onOpenOperations}>查看流水 <ChevronRight aria-hidden/></button>
      </header>
      {rows.length ? <ul className="cp-focus-list">{rows.slice(0, 3).map(row => {
        const incoming = row.type === 'convert' && row.targetFundCode === code && row.fundCode !== code
        const label = row.type === 'convert' ? incoming ? '转换转入' : '转换转出'
          : operationName(row.type || '')
        return <li key={row.id}>
          <time className="figure" dateTime={row.date ?? undefined}>{row.date || EMPTY}</time>
          <span>{label}{row.pending && <small>待确认</small>}</span>
          <strong className="figure">{money(amount(incoming ? row.targetAmount : row.amount))}</strong>
        </li>
      })}</ul> : <p className="cp-focus-empty">暂无已采集的该基金足迹</p>}
    </article>
  </section>
}
