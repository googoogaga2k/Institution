import { useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Building2, CircleEllipsis, Repeat2 } from 'lucide-react'
import { FundCompanyMark } from '@/components/fund-company-identity'
import type { Amount, Operation } from '@/lib/creator-api'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { amount, money } from './creator-home-overview'
import { dayLabel, operationAction, operationActions, operationStatus } from './creator-operation-model'

const actionIcons = {
  buy: ArrowDownLeft,
  auto_invest: Repeat2,
  sell: ArrowUpRight,
  convert: ArrowLeftRight,
}

function PreviewFund({ code, name, company, value, direction, pending }: {
  code: string | null; name: string | null; company?: string
  value: Amount | null; direction?: '转出' | '转入'; pending?: boolean
}) {
  const search = { dir: 'funds', q: code ?? '', pageSize: 10 }
  const match = useQuery({
    queryKey: peerKeys.funds(search),
    queryFn: ({ signal }) => peerApi.funds(search, signal),
    enabled: !!code && /^\d{6}$/.test(code) && (!name || !company),
    staleTime: 5 * 60_000,
    select: data => data.funds.find(fund => fund.code === code),
  })
  const owner = company || match.data?.owner
  const mark = owner?.replace(/基金管理(?:股份有限公司|有限责任公司|有限公司)$/, '基金')
  return <div className="cp-preview-fund">
    <span className="cp-preview-company" title={owner || '基金公司暂无标识'}>
      {mark ? <FundCompanyMark key={mark} name={mark} /> : <Building2 size={14} aria-hidden="true" />}
    </span>
    <div className="cp-preview-title">
      <span>{name || match.data?.name || code || '基金未披露'}</span>
      <small className="figure">{[direction, code].filter(Boolean).join(' · ')}</small>
    </div>
    <div className="cp-preview-money figure">
      <b>{money(amount(value))}</b>
      {pending && <small>待确认</small>}
    </div>
  </div>
}

export function CreatorCalendarPreview({ date, rows, fundCount, companies }: {
  date: string; rows: Operation[]; fundCount: number; companies: ReadonlyMap<string, string>
}) {
  return <div className="cp-calendar-tooltip" data-has-rows={rows.length > 0 || undefined}>
    <div className="cp-preview-header"><strong>{dayLabel(date)}</strong>
      {rows.length > 0 && <small>{rows.length} 笔 · {fundCount} 只基金</small>}
    </div>
    {rows.length ? <ul className="cp-preview-operations" aria-label="当日操作预览">
      {rows.map(row => {
        const action = operationAction(row)
        const Icon = action ? actionIcons[action] : CircleEllipsis
        const label = operationActions.find(option => option.value === action)?.label || '基金操作'
        return <li key={row.id} className="cp-preview-trade">
          <span className="cp-preview-action" data-action={action ?? undefined} title={label} role="img" aria-label={label}>
            <Icon size={15} aria-hidden="true" />
          </span>
          <div className="cp-preview-legs">
            <PreviewFund code={row.fundCode} name={row.fundName} company={companies.get(row.fundCode ?? '')}
              value={row.amount} direction={action === 'convert' ? '转出' : undefined} pending={operationStatus(row) === '待确认'} />
            {action === 'convert' && (row.targetFundCode || row.targetFundName) && (
              <PreviewFund code={row.targetFundCode} name={row.targetFundName} company={companies.get(row.targetFundCode ?? '')}
                value={row.targetAmount} direction="转入" />
            )}
          </div>
        </li>
      })}
    </ul> : <p className="cp-preview-empty">无符合条件的基金操作</p>}
    <small className="cp-preview-footer">点击日期筛选下方操作流水</small>
  </div>
}
