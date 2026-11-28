import type { ReactNode } from 'react'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { PersonAvatar } from '@/components/person-avatar'
import { PlatformIcon, platformLabel } from '@/components/platform-icon'
import { creatorDisplayName } from '@/lib/creator-labels'

export function CreatorIdentity({
  id,
  name,
  avatar,
  platform,
  subtitle,
  fund,
}: {
  id: string | null
  name: string | null
  avatar?: string | null
  platform?: string
  subtitle?: ReactNode
  fund?: string
}) {
  const label = id ? creatorDisplayName(name, id) : name?.trim() || '匿名持有人'
  const search = fund ? { kind: 'hold' as const, product: fund, origin: 'peers' as const } : undefined
  const portrait = <PersonAvatar key={avatar ?? ''} name={label} src={avatar}/>
  return (
    <div className="flex min-w-0 items-center gap-3">
      {id ? <DetailLink
        to="/creators/$creatorId"
        params={{ creatorId: id }}
        search={search}
        aria-label={'查看 ' + label + ' 完整档案'}
        tabIndex={-1}
        className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-ring"
      >
        {portrait}
      </DetailLink> : portrait}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="inline-flex items-center gap-1.5">
          {id ? <DetailLink to="/creators/$creatorId" params={{ creatorId: id }} search={search} className="card-title-art break-words hover:text-primary hover:underline">
            {label}
          </DetailLink> : <span className="card-title-art break-words">{label}</span>}
          {platform && (
            <span role="img" aria-label={platformLabel(platform)} title={platformLabel(platform)}>
              <PlatformIcon name={platform} />
            </span>
          )}
        </span>
        {typeof subtitle === 'string' ? <small className="text-xs text-muted-foreground">{subtitle}</small> : subtitle}
      </div>
    </div>
  )
}
