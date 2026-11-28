import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { KeywordInput } from '@/components/keyword-input'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { COMPARE_MAX } from '@/lib/compare'
import { peerApi, peerKeys } from '@/lib/peer-api'

export function FundComparePicker({
  selected,
  onAdd,
  category,
  buttonLabel,
}: {
  selected: readonly string[]
  onAdd: (code: string) => void
  buttonLabel?: string
  category?: string
}) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const filters = { q: keyword, category, pageSize: 20 }
  const query = useQuery({
    queryKey: peerKeys.funds(filters),
    queryFn: ({ signal }) => peerApi.funds(filters, signal),
    enabled: open && Boolean(keyword || category),
  })
  const full = selected.length >= COMPARE_MAX
  const label = buttonLabel ?? (category ? '添加同类基金' : '添加基金')
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        <Button label={label} variant={category ? 'ghost' : 'secondary'} size="sm" isDisabled={full} icon={<Plus size={14} />} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[350px] p-3">
        <div className="flex flex-col gap-2">
          <KeywordInput
            label="搜索基金"
            placeholder="输入基金名称或代码，按回车搜索"
            value={keyword}
            onSearch={value => setKeyword(value.trim())}
          />
          {(keyword || category) &&
            (query.isPending ? (
              <p role="status" className="py-2 text-xs text-ink-secondary">
                正在搜索基金
              </p>
            ) : query.isError ? (
              <Button label="重试搜索" size="sm" variant="ghost" onClick={() => void query.refetch()} />
            ) : !query.data.funds.length ? (
              <DataPlaceholder size="compact" title="未找到匹配的基金" />
            ) : (
              <ul className="max-h-64 divide-y divide-border overflow-y-auto" aria-label="基金搜索结果">
                {query.data.funds.map(fund => (
                  <li key={fund.code} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-xs font-medium text-foreground">{fund.name ?? fund.code}</span>
                      <span className="tabular truncate text-xs text-ink-tertiary">
                        {fund.code}
                        {fund.owner && ` · ${fund.owner}`}
                      </span>
                    </div>
                    <Button
                      label={selected.includes(fund.code) ? '已选' : '添加'}
                      size="sm"
                      variant="ghost"
                      aria-label={`添加 ${fund.name ?? fund.code} ${fund.code}`}
                      isDisabled={full || selected.includes(fund.code)}
                      onClick={() => {
                        onAdd(fund.code)
                        setOpen(false)
                      }}
                    />
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
