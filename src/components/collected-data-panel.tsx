import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Button } from '@/components/ui/button'
import {
  collectedPath,
  readFieldPage,
  useCollectedRun,
  type CollectedField as Field,
  type CollectedSource as Source,
  type Resource,
} from '@/lib/collected-data'

export { useCollectedRun } from '@/lib/collected-data'

const labels: Record<string, string> = {
  'transformSelect.searchFundByKey': '基金搜索结果',
  'detail2023.query': '基金概况、运营标签与交易规则',
  'detail2020.query': '用户偏好、收益与基金资料',
  'detailv4.query': '基金基础信息、收益与费率',
  'archive.summary': '基金档案、经理与投资策略',
  'detail2023.queryArchive': '基金档案详情',
  'archive.stockRate': '持仓股票',
  'archive.industry': '行业配置',
  'archive.dividend': '分红记录',
  'archive.noticeList': '公告',
  'fundAnalysis.index': '风险收益分析',
  'netValue.query': '历史净值',
  'performance.query': '业绩走势与基准',
  'detail2023.queryHistoryPerformance': '区间收益与同类排名',
  'detail2023.queryDrawdown': '历史回撤',
  'indicators360.query': '基金综合指标',
  'estimate.query': '基金估值',
  'gridStrategy.query': '网格策略',
  'fundAnalysis.queryFundYield': '基金收益分析',
  queryPublicId: '平台账号类型',
  wealthProfileHome: '达人资料',
  isFollowed: '采集账号关注状态',
  queryCalendar: '交易日历',
  wealthFacadeEntries: '达人主页入口',
  queryFeeds: '足迹、交易与笔记',
  queryUserProfitYieldLine: '收益曲线与行业收益',
  queryUserAssetItemList: '资产分组与持仓',
}
const types: Record<string, string> = {
  object: '对象',
  array: '数组',
  null: '空值',
  string: '文本',
  number: '数值',
  boolean: '布尔值',
}
const inputClass = 'min-w-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm text-foreground'
const capturedAt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function sourceName(source: Source) {
  const name = source.op.split('.').slice(-2).join('.')
  return labels[name] ?? labels[name.split('.').at(-1) ?? ''] ?? source.op
}

function sourceHint(source: Source) {
  if (source.op.endsWith('.queryFeeds')) return '例如 operationList、profitList、noteList'
  if (source.op.endsWith('.detail2023.query')) return '例如 boardTags、analysisIndicator'
  return '输入字段名或路径'
}

function fieldValue(field: Field) {
  if (field.nodeType === 'null') return 'null'
  if (field.nodeType === 'object' || field.nodeType === 'array') return field.scalarValue ?? '—'
  if (field.scalarValue === '') return '""'
  return field.scalarValue ?? '见下方展开的字段'
}

function SourceFields({ path, runId, source }: { path: string; runId: string; source: Source }) {
  const [draft, setDraft] = useState('')
  const [pathFilter, setPathFilter] = useState('')
  const [cursors, setCursors] = useState<Array<number | null>>([null])
  const afterNode = cursors.at(-1)
  const fields = useQuery({
    queryKey: ['collected-data', path, runId, source.replyNo, source.schemaVersion, pathFilter, afterNode],
    queryFn: ({ signal }) => readFieldPage(path, runId, source, pathFilter, afterNode, signal),
    staleTime: 60_000,
  })
  const page = fields.data
  const tableId = useId()

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={event => {
            event.preventDefault()
            const value = draft.trim()
            if (value === pathFilter) return
            setPathFilter(value)
            setCursors([null])
          }}
        >
          <label className="grid gap-1 text-xs text-muted-foreground">
            筛选字段
            <input
              type="search"
              maxLength={160}
              className={inputClass}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder={sourceHint(source)}
            />
          </label>
          <Button size="sm" type="submit" label="筛选" variant="secondary" />
        </form>
        <div className="flex items-center gap-2" aria-label="采集字段分页">
          <small aria-live="polite" className="text-muted-foreground">
            第 {cursors.length} 页
          </small>
          <Button
            size="sm"
            label="上一页"
            variant="secondary"
            isDisabled={cursors.length < 2 || fields.isPending}
            onClick={() => setCursors(previous => previous.slice(0, -1))}
          />
          <Button
            size="sm"
            label="下一页"
            variant="secondary"
            isDisabled={page?.nextAfterNode == null}
            onClick={() => {
              if (page?.nextAfterNode != null) setCursors(previous => [...previous, page.nextAfterNode])
            }}
          />
        </div>
      </div>
      {fields.isError ? (
        <PanelFeedback title="采集字段加载失败" onRetry={() => void fields.refetch()} />
      ) : fields.isPending ? (
        <p role="status" className="px-2 py-4 text-sm text-muted-foreground">
          正在读取采集字段…
        </p>
      ) : !page?.items.length ? (
        <DataPlaceholder size="compact" title={pathFilter ? '没有匹配的字段' : '这份响应未提供业务字段'} />
      ) : (
        <section role="region" tabIndex={0} aria-labelledby={tableId} className="max-h-96 min-w-0 overflow-auto rounded-lg border border-border">
          <table className="w-full table-fixed text-left text-sm">
            <caption id={tableId} className="sr-only">
              {sourceName(source)}字段和值
            </caption>
            <thead className="sticky top-0 z-10 bg-muted text-xs">
              <tr>
                <th scope="col" className="w-2/5 px-3 py-2">
                  字段路径
                </th>
                <th scope="col" className="w-16 px-2 py-2">
                  类型
                </th>
                <th scope="col" className="px-3 py-2">
                  原值
                </th>
              </tr>
            </thead>
            <tbody>
              {page.items.map(field => (
                <tr key={field.nodeNo} className="border-t border-border align-top">
                  <th scope="row" className="break-all px-3 py-1.5 text-xs font-normal text-muted-foreground">
                    <code>{field.jsonPointer}</code>
                  </th>
                  <td className="px-2 py-1.5 text-xs text-muted-foreground">{types[field.nodeType] ?? field.nodeType}</td>
                  <td className="whitespace-pre-wrap break-all px-3 py-1.5">{fieldValue(field)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}

function CollectedSources({ path, runId, sources }: { path: string; runId: string; sources: Source[] }) {
  const preferred = sources.find(source => source.op.endsWith('.detail2023.query') || source.op.endsWith('.wealthProfileHome'))
  const [replyNo, setReplyNo] = useState(preferred?.replyNo ?? sources[0].replyNo)
  const source = sources.find(item => item.replyNo === replyNo) ?? sources[0]
  return (
    <>
      <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
        接口来源
        <select className={inputClass + ' max-w-full'} value={source.replyNo} onChange={event => setReplyNo(Number(event.target.value))}>
          {sources.map(item => (
            <option key={item.replyNo} value={item.replyNo}>
              {sourceName(item)} · 第 {item.replyNo} 份响应
            </option>
          ))}
        </select>
      </label>
      <p className="break-all text-xs text-muted-foreground">
        {source.op.startsWith('com.alipay.') || source.op.startsWith('alipay.') ? '蚂蚁财富' : source.channel} · {source.op}
      </p>
      <SourceFields key={source.replyNo + ':' + source.schemaVersion} path={path} runId={runId} source={source} />
    </>
  )
}

export function CollectedDataPanel({ resource, subject }: { resource: Resource; subject: string }) {
  const path = collectedPath(resource, subject)
  const run = useCollectedRun(resource, subject)
  const data = run.data
  return (
    <section id="collected-data" aria-labelledby="collected-data-title" className="min-w-0 scroll-mt-20 space-y-3 border-t border-border py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="collected-data-title" className="panel-title-art">
          全量采集数据
        </h2>
        {data?.finishedAt && (
          <small className="text-muted-foreground">
            {capturedAt.format(new Date(data.finishedAt))}（北京时间） · {data.sources.length} 份接口响应
          </small>
        )}
      </header>
      {run.isError ? (
        <PanelFeedback title="采集记录加载失败" onRetry={() => void run.refetch()} />
      ) : run.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          正在读取最新采集记录…
        </p>
      ) : data?.runId && data.sources.length ? (
        <CollectedSources key={data.runId} path={path} runId={data.runId} sources={data.sources} />
      ) : (
        <DataPlaceholder size="compact" title="暂无结构化采集记录" />
      )}
    </section>
  )
}
