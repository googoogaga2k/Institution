import { creatorAttributeLabel, creatorDisplayName } from '@/lib/creator-labels'
import { Link } from '@tanstack/react-router'
import { FAV_LABEL, type FavItem } from '@/lib/favorites'

/**
 * 收藏条目：三类实体各自的唯一详情页。
 * 右栏面板与「我的收藏」页共用这一种行，避免两处各写一套跳转。
 */
export function FavLink({ item }: { item: FavItem }) {
  const label = (
    <span className="block truncate text-sm text-foreground transition-colors hover:text-primary">
      {item.kind === 'creator' ? creatorDisplayName(item.name, item.id) : item.name}
    </span>
  )
  const meta = (
    <span className="mt-0.5 block truncate text-xs text-muted-foreground tabular">
      {(item.kind === 'creator' ? creatorAttributeLabel(item.sub) : item.sub) ?? FAV_LABEL[item.kind]}
    </span>
  )

  if (item.kind === 'fund') {
    return (
      <Link to="/fund/$code" params={{ code: item.id }} className="block rounded px-1 py-1 hover:bg-accent/40">
        {label}
        {meta}
      </Link>
    )
  }
  if (item.kind === 'company') {
    return (
      <Link to="/company/$owner" params={{ owner: item.id }} className="block rounded px-1 py-1 hover:bg-accent/40">
        {label}
        {meta}
      </Link>
    )
  }
  return (
    <Link to="/creators/$creatorId" params={{ creatorId: item.id }} className="block rounded px-1 py-1 hover:bg-accent/40">
      {label}
      {meta}
    </Link>
  )
}
