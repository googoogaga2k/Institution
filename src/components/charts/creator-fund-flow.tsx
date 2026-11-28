import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EMPTY, tradeYuan } from '@/lib/format'
import { cn } from '@/lib/utils'

export type CashSide = { count: number; amount: number | null }
export type FundFlow = { id: string; code: string | null; name: string; buy: CashSide; sell: CashSide }

const PREVIEW_COUNT = 8

export function FundFlowValue({ side, direction }: { side: CashSide; direction: 'buy' | 'sell' }) {
  const amount = side.amount
  const tone = direction === 'buy' ? 'text-positive' : 'text-negative'
  return (
    <span className="inline-flex max-w-full flex-wrap items-baseline justify-end gap-x-1.5 whitespace-nowrap tabular sm:gap-x-2">
      <span className={cn('font-medium', amount != null && amount > 0 && tone)}>{tradeYuan(amount)}</span>
      {side.count > 0 && <span className="text-xs text-muted-foreground"><span aria-hidden>· </span>{side.count.toLocaleString('zh-CN')} 笔</span>}
    </span>
  )
}

export function CreatorFundFlow({ funds, onSelect }: { funds: FundFlow[]; onSelect: (code: string) => void }) {
  const [expanded, setExpanded] = useState(false)
  const visibleFunds = expanded ? funds : funds.slice(0, PREVIEW_COUNT)
  return (
    <>
      <table aria-label="按基金汇总的达人买卖" className="w-full table-fixed border-separate border-spacing-0 text-xs sm:text-sm">
        <thead className="text-muted-foreground">
          <tr className="[&>th]:border-b [&>th]:border-border [&>th]:px-2 [&>th]:py-2">
            <th scope="col" className="w-2/5 text-left font-medium">基金</th>
            <th scope="col" className="text-right font-medium">买入</th>
            <th scope="col" className="text-right font-medium">卖出</th>
          </tr>
        </thead>
        <tbody>
          {visibleFunds.map(fund => {
            const code = fund.code
            return (
              <tr key={fund.id} className="[&>td]:border-b [&>td]:border-border [&>td]:px-2 [&>td]:py-2.5 hover:bg-muted/30">
                <td className="break-words">
                  {code ? (
                    <button
                      type="button"
                      onClick={() => onSelect(code)}
                      aria-label={`查看${fund.name}净值与操作`}
                      className="rounded-sm text-left font-medium underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {fund.name}
                    </button>
                  ) : fund.name || EMPTY}
                </td>
                <td className="text-right"><FundFlowValue side={fund.buy} direction="buy" /></td>
                <td className="text-right"><FundFlowValue side={fund.sell} direction="sell" /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {funds.length > PREVIEW_COUNT && (
        <div className="flex justify-center pt-2">
          <Button
            label={expanded ? '收起基金' : `查看全部 ${funds.length} 只基金`}
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          />
        </div>
      )}
    </>
  )
}
