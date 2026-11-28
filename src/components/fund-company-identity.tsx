import { useState, useSyncExternalStore } from 'react'
import { session } from '@/lib/session'

export function FundCompanyMark({ name }: { name: string }) {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const [failed, setFailed] = useState<string[]>([])
  const own = name === account?.customerShortName || name === account?.customerName
  const sources = [
    own && account?.companyAvatar,
    own && account?.companyAlternateAvatar,
    import.meta.env.BASE_URL + 'company-logos/' + encodeURIComponent(name) + '.webp',
  ]
  const src = sources.find((url): url is string => typeof url === 'string' && !!url && !failed.includes(url))
  return src ? <img src={src} alt="" width={24} height={24} loading="lazy" onError={() => setFailed(prev => [...prev, src])}
    className="size-6 shrink-0 rounded-md bg-white object-contain p-0.5"/>
    : <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/8 text-xs text-primary">{name.slice(0, 1)}</span>
}

export function FundCompanyIdentity({ name }: { name: string }) {
  return <><FundCompanyMark name={name}/><span className="truncate">{name}</span></>
}
