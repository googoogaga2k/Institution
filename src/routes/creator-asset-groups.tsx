import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { beijingDate, useCreatorFields, type CreatorFields } from '@/lib/creator-collection'
import { EMPTY, num, pct, signed, tone } from '@/lib/format'

function yuan(tree: CreatorFields, path: string) {
  const cents = tree.number(path + '/cent')
  const factor = tree.number(path + '/centFactor') ?? 100
  return cents == null || factor <= 0 ? null : cents / factor
}

function Asset({ tree, path }: { tree: CreatorFields; path: string }) {
  const get = (key: string) => tree.text(path + '/' + key)
  const code = get('fundcode'), name = get('fundNameAbbr') || get('fundname') || code || '未披露基金名称'
  const asset = yuan(tree, path + '/asset')
  const rate = tree.number(path + '/holdingProfitRate/value')
  const facts = [
    ['基金类型', get('fundType')], ['机构', get('fundInstName')], ['持有份额', get('assetUnit/value')],
    ['可用份额', get('availableUnit/value')], ['冻结份额', get('freezeUnit/value')],
    ['待确认资产（元）', num(yuan(tree, path + '/confirmingAsset'))],
    ['昨日收益（元）', signed(yuan(tree, path + '/yesterdayProfit'))], ['持有收益（元）', signed(yuan(tree, path + '/holdingProfit'))],
    ['持有收益率', pct(rate == null ? null : rate * 100)], ['累计收益（元）', signed(yuan(tree, path + '/totalProfit'))],
    ['收益日期', beijingDate(get('profitDate'))],
  ]
  return <details className="cp-record">
    <summary><strong>{name}</strong><small>{code || '代码未披露'}</small><b>{asset == null ? EMPTY : '¥' + num(asset)}</b><ChevronDown/></summary>
    <dl className="cp-facts">{facts.map(([label, value]) => <section key={label}><dt>{label}</dt><dd className={label === '持有收益率' ? tone(rate) : undefined}>{value ?? EMPTY}</dd></section>)}</dl>
    {code && <DetailLink className="cp-more" to="/fund/$code" params={{code}}>查看基金详情</DetailLink>}
  </details>
}

export function CreatorAssetGroups({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState<number>()
  const query = useCreatorFields(id, 'queryUserAssetItemList', '/assetGroups', open, reply)
  const fields = query.data
  const groups = fields?.children('/assetGroups') ?? []
  return <details className="cp-asset-groups" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>资产分组与份额明细{fields && <small>{groups.length} 个分组 · {groups.reduce((sum, group) => sum + fields.children(group + '/assetItemList').length, 0)} 条持仓</small>}<ChevronDown/></summary>
    {open && <section>
      {query.sources.length > 1 && <label className="cp-source-select">资产来源 <select value={query.source?.replyNo} onChange={e => setReply(Number(e.target.value))}>
        {query.sources.map(s => <option key={s.replyNo} value={s.replyNo}>第 {s.replyNo} 份响应</option>)}</select></label>}
      {query.failed ? <PanelFeedback title="资产分组加载失败" onRetry={() => void query.retry()} /> : query.loading ? <p className="cp-loading" role="status">正在读取资产分组…</p>
        : !fields || !groups.length ? <DataPlaceholder size="compact" title="暂无已采集资产分组"/> : groups.map(group => {
          const list = fields.children(group + '/assetItemList')
          const ratio = fields.text(group + '/groupRatio')
          return <section className="cp-asset-group" key={group}>
            <header><h3>{fields.text(group + '/name') || fields.text(group + '/fullName') || '未命名分组'}</h3>
              {ratio && <b>{ratio.replace(/%$/, '')}%</b>}{fields.text(group + '/hasNext') === 'true' && <small>该分组还有更多持仓</small>}</header>
            {list.map(path => <Asset key={path} tree={fields} path={path} />)}
          </section>
        })}
    </section>}
  </details>
}
