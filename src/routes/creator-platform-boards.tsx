import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { ChevronRight } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { overlaySize } from '@/components/layout/overlay-size'
import { plazaPanel } from '@/components/layout/plaza'
import { PersonAvatar } from '@/components/person-avatar'
import { PlatformIcon } from '@/components/platform-icon'
import { PlazaRail } from '@/components/plaza-rail'
import { Segmented } from '@/components/segmented'
import type { CreatorRow, CreatorPlatform } from '@/lib/creator-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { num } from '@/lib/format'
import { compactCount, type ContentIndex } from './creator-discovery-data'

const modes = [{ value: 'fans', label: '粉丝榜' }, { value: 'interactions', label: '互动榜' }, { value: 'trades', label: '交易榜' }] as const
type Mode = (typeof modes)[number]['value']
type BoardCreator = Pick<CreatorRow, 'id' | 'name' | 'avatarUrl' | 'platforms'>
type Rank = { row: BoardCreator; platform: string; holdings: number | null; value: number }

function RankList({ items, unit, preview = false }: { items: Rank[]; unit: string; preview?: boolean }) {
  return <ol className="divide-y divide-border/65">{(preview ? items.slice(0, 3) : items).map(({row, platform, holdings, value}, index) => {
    const name = creatorDisplayName(row.name, row.id)
    return <li key={row.id}><Link to="/creators/$creatorId" params={{creatorId:row.id}} className="flex w-full items-center gap-2 rounded-lg py-2.5 text-left hover:bg-primary/5">
      <b className={'figure w-5 shrink-0 text-center text-xs ' + (index === 0 ? 'text-primary' : 'text-muted-foreground')}>{index + 1}</b>
      <PersonAvatar name={name} src={row.avatarUrl}/>
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1"><strong className="truncate text-sm">{name}</strong><PlatformIcon name={platform}/></span>
        <small className="figure block text-xs text-muted-foreground">{holdings == null ? '持仓未披露' : '持仓 ¥' + num(holdings, 2)}</small></span>
      <span className="shrink-0 text-right"><b className="figure block text-sm">{compactCount(value)}</b><small className="text-xs text-muted-foreground">{unit}</small></span>
    </Link></li>
  })}</ol>
}

export function CreatorPlatformBoards({ rows, platforms, content, span, ready, onRetry }: {
  rows: BoardCreator[]; platforms: CreatorPlatform[]; content: ContentIndex; span: number; ready: boolean
  onRetry?: () => void
}) {
  const [mode, setMode] = useState<Mode>('fans')
  const [expanded, setExpanded] = useState<string>()
  const title = modes.find(m => m.value === mode)!.label
  const unit = mode === 'fans' ? '粉丝' : mode === 'trades' ? '笔交易' : '次互动'
  const period = mode === 'fans' ? '按平台账号粉丝数' : mode === 'trades' ? '近 30 天确认交易' : '近 ' + span + ' 天点赞及评论'
  const covered = mode === 'interactions' ? platforms.filter(platform => platform.interactionsAvailable) : platforms
  const boards = covered.map(platform => {
    const items: Rank[] = []
    for (const row of rows) {
      const account = row.platforms.find(p => p.id === platform.id)
      if (!account) continue
      const value = mode === 'interactions' ? content.get(row.id)?.interactions : account[mode]
      if (value == null) continue
      items.push({ row, platform: platform.name, holdings: account.holdingAmount == null ? null : Number(account.holdingAmount), value: Number(value) })
    }
    items.sort((a,b) => b.value - a.value || a.row.id.localeCompare(b.row.id))
    return { platform, items }
  })
  const chosen = boards.find(b => b.platform.id === expanded)
  return <section className={plazaPanel + ' p-4 sm:p-5'}>
    <PlazaRail label="达人平台榜单" resetKey={mode} controls={<>{mode === 'interactions' && <small className="text-ink-tertiary">互动统计覆盖蚂蚁财富</small>}<Segmented label="榜单类型" value={mode} options={[...modes]} onChange={setMode}/></>}>
      {boards.length === 0 && <DataPlaceholder size="compact" title="当前平台范围没有可用榜单"/>}
      {boards.map(({ platform, items }) => <article key={platform.id} className="min-h-60 min-w-0 basis-[min(92%,26rem)] shrink-0 snap-start rounded-xl border border-border/65 bg-primary/[.025] p-3.5 lg:basis-[calc((100%-1rem)/3)]">
        <header className="flex items-center gap-2"><PlatformIcon name={platform.name}/><h3 className="card-title-art">{platform.name}</h3>
          {items.length > 0 && <button type="button" aria-label={'查看更多' + platform.name + title} onClick={() => setExpanded(platform.id)}
            className="ml-auto inline-flex items-center text-xs font-semibold text-primary">查看更多<ChevronRight size={13}/></button>}</header>
        <p className="my-2 text-xs text-muted-foreground" title={mode === 'fans' ? '同平台有多个账号时，采用粉丝最多的账号。' : period}>{title} · {period}</p>
        {mode === 'interactions' && onRetry ? <PanelFeedback title="互动数据加载失败" onRetry={onRetry}/>
          : mode === 'interactions' && !ready ? <p className="py-8 text-center text-xs text-muted-foreground">正在加载互动数据…</p>
          : items.length ? <RankList items={items} unit={unit} preview/> : <DataPlaceholder size="compact" title="暂无该榜单数据"/>}
      </article>)}
    </PlazaRail>
    {chosen && <Dialog aria-label={chosen.platform.name + title} isOpen onOpenChange={() => setExpanded(undefined)} width={overlaySize.dialog.standard} padding={0}>
      <DialogHeader title={chosen.platform.name + ' · ' + title} subtitle={period + ' · ' + chosen.items.length + ' 位达人'} hasDivider onOpenChange={() => setExpanded(undefined)}/>
      <section className="max-h-[65dvh] overflow-auto px-5"><RankList items={chosen.items} unit={unit}/></section>
    </Dialog>}
  </section>
}
