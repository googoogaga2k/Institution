import { AppWindow } from 'lucide-react'
import { productPlatformName } from '@/lib/sentiment-api'

const artwork: Record<string, string> = {
  蚂蚁财富: 'ant-wealth', 小红书: 'rednote', 抖音: 'douyin', 微博: 'weibo',
  微信公众号: 'weixin-official', 京东金融: 'jd-finance', 雪球: 'xueqiu', 天天基金: 'tiantian-fund',
  天天基金吧: 'tiantian-fund',
}

export function platformLabel(name: string) {
  if (['ant_finance', 'antfortune', '蚂蚁财富社区', '蚂蚁金融'].includes(name)) return '蚂蚁财富'
  return productPlatformName(name)
}

export function hasPlatformArtwork(name: string) {
  return Object.hasOwn(artwork, platformLabel(name))
}

export function PlatformIcon({ name }: { name: string }) {
  const asset = artwork[platformLabel(name)]
  return asset
    ? <img alt="" width={18} height={18} className="size-4.5 shrink-0 rounded-sm object-contain" src={import.meta.env.BASE_URL + 'platform-icons/' + asset + '.webp'}/>
    : <AppWindow size={17} aria-hidden className="shrink-0 text-muted-foreground"/>
}

export function PlatformIdentity({ name }: { name: string }) {
  return <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 align-middle">
    <PlatformIcon name={name}/><span className="truncate">{platformLabel(name)}</span>
  </span>
}
