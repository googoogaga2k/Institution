import { Check, Plus, Star } from 'lucide-react'
import { ToggleButton } from '@/components/ui/checkbox'
import { Tooltip } from '@/components/ui/tooltip'
import { useFavoriteToggle, type FavKind } from '@/lib/favorites'
import { cn } from '@/lib/utils'

export function FavoriteButton({
  kind,
  id,
  name,
  sub,
  size = 'sm',
  showLabel = false,
  className,
}: {
  kind: FavKind
  id: string
  name: string
  sub?: string
  size?: 'sm' | 'md'
  showLabel?: boolean
  className?: string
}) {
  const { active, pending, toggle } = useFavoriteToggle(kind, id)
  const ariaLabel = active ? `取消收藏 ${name}` : `收藏 ${name}`

  return (
    <Tooltip content={active ? '取消收藏' : '加入我的收藏'}>
      <ToggleButton
        size="sm"
        isSelected={active}
        isDisabled={pending}
        aria-label={ariaLabel}
        icon={
          showLabel ? (
            active ? <Check aria-hidden size={13} /> : <Plus aria-hidden size={13} />
          ) : (
            <Star aria-hidden className={cn('size-3.5', active && 'fill-current text-(--chart-5)')} />
          )
        }
        className={cn(
          'shrink-0',
          showLabel ? 'h-7 px-2' : size === 'md' ? 'size-7 p-0' : 'size-6 p-0',
          className,
        )}
        onClick={event => {
          event.preventDefault()
          event.stopPropagation()
          toggle({ name, sub })
        }}
      >
        {showLabel ? (active ? '已收藏' : '收藏') : null}
      </ToggleButton>
    </Tooltip>
  )
}
