import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ObjectStepper<T>({
  rows,
  index,
  onSelect,
}: {
  rows: readonly T[]
  index: number
  onSelect: (row: T) => void
}) {
  if (index < 0 || rows.length < 2) return null
  return (
    <div className="flex items-center gap-1" aria-label="浏览当前结果">
      <Button
        isIconOnly
        label="上一条"
        size="sm"
        variant="ghost"
        icon={<ChevronLeft aria-hidden className="size-4" />}
        isDisabled={index === 0}
        onClick={() => onSelect(rows[index - 1])}
      />
      <span aria-live="polite" className="tabular text-xs text-ink-secondary">
        {index + 1} / {rows.length}
      </span>
      <Button
        isIconOnly
        label="下一条"
        size="sm"
        variant="ghost"
        icon={<ChevronRight aria-hidden className="size-4" />}
        isDisabled={index === rows.length - 1}
        onClick={() => onSelect(rows[index + 1])}
      />
    </div>
  )
}
