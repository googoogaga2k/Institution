import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { operationName, numeric } from '@/lib/fund-operations'
import { num } from '@/lib/format'
import { productQueries, type CreatorOperation, type ProductDetail } from '@/lib/product-api'

type OperationKind = 'all' | 'buy' | 'sell' | 'convert'
const operationKinds: { value: OperationKind; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'buy', label: '买入' },
  { value: 'sell', label: '卖出' },
  { value: 'convert', label: '转换' },
]

function FundOperationDetails({ code, rows }: { code: string; rows: CreatorOperation[] }) {
  return <ul className="mt-1 divide-y divide-border text-sm">
    {rows.map(operation => {
      const incoming = operation.type === 'convert' && operation.targetFundCode === code && operation.fundCode !== code
      const amount = numeric(incoming ? operation.targetAmount : operation.amount)
      const shares = incoming ? null : numeric(operation.shares)
      const label = operation.type === 'convert' ? incoming ? '转换转入' : '转换转出' : operationName(operation.type)
      return <li key={operation.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
        <time dateTime={operation.date} className="figure text-xs text-ink-secondary">{operation.date}</time>
        <b>{label}</b>
        {operation.type === 'convert' && <span className="text-xs text-ink-secondary">
          {operation.fundName || operation.fundCode || '未披露'} → {operation.targetFundName || operation.targetFundCode || '未披露'}
        </span>}
        <span className="figure ml-auto">
          {[amount != null && num(amount) + ' 元', shares != null && num(shares) + ' 份'].filter(Boolean).join(' / ') || '金额未披露'}
        </span>
        <small className="text-ink-secondary">{operation.pending ? '待确认' : '已确认'}</small>
      </li>
    })}
  </ul>
}

export function FundHolderOperations({ code, creatorId, name, activity }: {
  code: string
  creatorId: string
  name: string
  activity?: ProductDetail['creatorActivity']
}) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<OperationKind>('all')
  const query = useQuery({ ...productQueries.detail(code), enabled: open && activity === undefined })
  const data = activity === undefined ? query.data?.creatorActivity : activity
  const rows = (data?.rows ?? []).filter(row =>
    row.creatorId === creatorId &&
    (row.fundCode === code || (row.type === 'convert' && row.targetFundCode === code)) &&
    (row.type === 'buy' || row.type === 'plan' || row.type === 'sell' || row.type === 'convert')
  )
  const visible = rows.filter(row => kind === 'all' || row.type === kind || (kind === 'buy' && row.type === 'plan'))
  const title = name + '的操作记录'
  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) setKind('all')
  }
  return <Dialog label={title} isOpen={open} onOpenChange={changeOpen} width="40rem" trigger={<Button size="xs" variant="secondary" className="shrink-0"
    label="操作记录" aria-label={title}/>}>
    <DialogHeader title={title} subtitle={data && data.from + ' 至 ' + data.through} onOpenChange={changeOpen}/>
    <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
      <Segmented label="操作类型" options={operationKinds} value={kind} onChange={setKind}/>
      {data === undefined && query.isError ? <PanelFeedback title="操作记录读取失败" onRetry={() => void query.refetch()}/>
        : data === undefined ? <Skeleton className="mt-3 h-24"/>
        : visible.length ? <FundOperationDetails code={code} rows={visible}/>
        : <DataPlaceholder size="compact" title={data == null ? '暂无可见的操作记录' : rows.length ? '暂无此类型的操作记录' : '该区间暂无已采集操作'}/>}
    </div>
  </Dialog>
}
