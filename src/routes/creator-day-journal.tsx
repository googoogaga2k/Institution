import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { beijingDate, publicHttpsUrl, useCreatorFields, type CreatorFields } from '@/lib/creator-collection'
import { EMPTY, pct, signed, tone } from '@/lib/format'

const tradeLabels: Record<string, string> = { BUY: '买入', SELL: '卖出', AUTO_INVEST_BUY: '定投', CONVERT: '转换', CONVERT_IN: '转换转入', CONVERT_OUT: '转换转出' }
const statusLabels: Record<string, string> = { CONFIRMED: '已确认', SUCCESS: '成功', PENDING: '待确认', PROCESSING: '处理中', CONFIRMING: '确认中', CANCELED: '已撤单', CANCELLED: '已撤单', FAIL: '失败' }

function ProductLeg({ fields, path, label }: { fields: CreatorFields; path: string; label: string }) {
  const get = (key: string) => fields.text(path + '/' + key)
  const name = get('fundName'), code = get('fundCode')
  const values = [
    ['申请金额（元）', get('applyAmount')], ['确认金额（元）', get('confirmAmount')],
    ['申请日期', beijingDate(get('applyDate') || get('applyTime'))], ['确认日期', beijingDate(get('confirmDate') || get('confirmTime'))],
    ['申请份额', get('applyShare/value') ?? get('applyShare')], ['确认份额', get('confirmShare/value') ?? get('confirmShare')],
  ]
  return <section className="cp-trade-leg">
    <header><small>{label}</small><strong>{code ? <DetailLink to="/fund/$code" params={{code}}>{name || code}</DetailLink> : name || EMPTY}</strong>{code && <code>{code}</code>}</header>
    <dl className="cp-facts">{values.map(([title, value]) => <section key={title}><dt>{title}</dt><dd>{value ?? EMPTY}</dd></section>)}</dl>
  </section>
}

function TradeRecord({ fields, path }: { fields: CreatorFields; path: string }) {
  const kind = fields.text(path + '/type/name') ?? ''
  const status = fields.text(path + '/status/name') ?? ''
  const hasOut = fields.children(path + '/convertOutProduct').length > 0
  const hasIn = fields.children(path + '/convertInProduct').length > 0
  const hasProduct = fields.children(path + '/product').length > 0
  const product = hasOut ? '/convertOutProduct' : '/product'
  const when = beijingDate(fields.text(path + '/transactionTime') ?? fields.text(path + '/canShowTime') ?? fields.text(path + '/date'), true)
  const name = fields.text(path + product + '/fundName') || fields.text(path + product + '/fundCode')
  return <details className="cp-record">
    <summary><b>{tradeLabels[kind] || kind || '基金操作'}</b><strong>{name || '基金未披露'}</strong><small>{statusLabels[status] || status}</small><ChevronDown/></summary>
    <p>{when && '操作时间 ' + when + '（北京时间）'}</p>
    {(hasProduct || (!hasOut && !hasIn)) && <ProductLeg fields={fields} path={path + '/product'} label="关联基金"/>}
    {hasOut && <ProductLeg fields={fields} path={path + '/convertOutProduct'} label="转出基金"/>}
    {hasIn && <ProductLeg fields={fields} path={path + '/convertInProduct'} label="转入基金"/>}
  </details>
}

function NoteRecord({ fields, path }: { fields: CreatorFields; path: string }) {
  const get = (key: string) => fields.text(path + '/' + key)
  const title = get('title') ?? get('summary') ?? '未命名笔记'
  const content = get('contentText') || get('content') || get('summary')
  const richText = fields.children(path + '/richNodes').map(p => fields.text(p + '/text')).filter(Boolean).join('')
  const images = fields.children(path + '/images').flatMap(p => publicHttpsUrl(fields.text(p + '/imageLink')) ?? [])
  const comments = fields.children(path + '/replyList')
  const trades = fields.children(path + '/operationList')
  return <details className="cp-record">
    <summary><strong>{title}</strong><small>{beijingDate(get('publishTime'), true)}</small><ChevronDown/></summary>
    <p>{[get('noteType') || get('contentType'), beijingDate(get('publishTime'), true)].filter(Boolean).join(' · ')}</p>
    {(richText || content) && <p className="cp-note-body">{richText || content}</p>}
    {content && richText && content !== richText && <details><summary>原文正文</summary><p className="cp-note-body">{content}</p></details>}
    {images.length > 0 && <ul className="cp-note-images">{images.map((href, i) => <li key={i}><a href={href} target="_blank" rel="noreferrer">
      <img src={href} alt={title + ' 配图 ' + (i + 1)} loading="lazy" decoding="async" referrerPolicy="no-referrer"/></a></li>)}</ul>}
    <dl className="cp-facts">{[['阅读','readCount'], ['点赞','praiseNumber'], ['评论','commentNumber'], ['转发','repostCount']].map(([label,key]) =>
      <section key={key}><dt>{label}</dt><dd>{get(key) ?? EMPTY}</dd></section>)}</dl>
    {comments.length > 0 && <details><summary>附带评论与回复（{comments.length}）</summary><ul className="cp-replies">{comments.map(p =>
      <li key={p}>{fields.text(p + '/content') || fields.children(p + '/richNodes').map(n => fields.text(n + '/text')).join('') || '正文未披露'}</li>)}</ul></details>}
    {trades.length > 0 && <section><h4>笔记内操作（{trades.length}）</h4>{trades.map(p => <TradeRecord key={p} fields={fields} path={p} />)}</section>}
  </details>
}

function DayRecords({ id, prefix, reply }: { id: string; prefix: string; reply?: number }) {
  const day = useCreatorFields(id, 'queryFeeds', prefix + '/', true, reply)
  const fields = day.data
  if (day.failed) return <PanelFeedback title="当日记录加载失败" onRetry={() => void day.retry()}/>
  if (day.loading) return <p role="status" className="cp-loading">正在读取当日记录…</p>
  if (!fields) return null
  const trades = fields.children(prefix + '/operationList')
  const notes = fields.children(prefix + '/noteList')
  const profits = fields.children(prefix + '/profitList')
  if (!trades.length && !notes.length && !profits.length) return <DataPlaceholder size="compact" title="当日未返回足迹、笔记或期间收益"/>
  return <section className="cp-journal-rows">
    {trades.length > 0 && <section><h3>独立足迹 <small>{trades.length} 笔</small></h3>{trades.map(path => <TradeRecord fields={fields} key={path} path={path}/>)}</section>}
    {notes.length > 0 && <section><h3>笔记 <small>{notes.length} 篇 · 内含 {notes.reduce((n,p) => n + fields.children(p + '/operationList').length, 0)} 笔操作</small></h3>
      {notes.map(path => <NoteRecord fields={fields} key={path} path={path}/>)}</section>}
    {profits.length > 0 && <section><h3>期间收益 <small>{profits.length} 条</small></h3><dl className="cp-periods">{profits.map(path => {
      const cents = fields.number(path + '/profitAmount/cent')
      const factor = fields.number(path + '/profitAmount/centFactor') ?? 100
      const number = fields.number(path + '/profitAmount') ?? (cents != null && factor > 0 ? cents / factor : fields.number(path + '/profitAmountFormat'))
      const ratio = fields.number(path + '/profitYield')
      return <section key={path}><dt>{beijingDate(fields.text(path + '/periodStartDate')) ?? EMPTY} 至 {beijingDate(fields.text(path + '/periodEndDate')) ?? EMPTY}</dt>
        <dd className={tone(number)}>{number == null ? fields.text(path + '/profitAmountFormat') || EMPTY : signed(number) + ' 元'}</dd>
        <dd className={tone(ratio)}>{ratio == null ? fields.text(path + '/profitYieldFormat') || EMPTY : pct(ratio * 100)}</dd></section>
    })}</dl></section>}
  </section>
}

export function CreatorDayJournal({ id, open, setOpen, selectedDate, onDate }: { id: string; open: boolean;
  setOpen: (value: boolean) => void; selectedDate: string; onDate: (date: string) => void }) {
  const [reply, setReply] = useState<number>()
  const index = useCreatorFields(id, 'queryFeeds', '/date', open, reply)
  const dates = useMemo(() => Array.from(index.data?.entries() ?? []).flatMap(([path,value]) => {
    const match = /^(\/feeds\/\d+)\/date$/.exec(path)
    const date = match && beijingDate(value)
    return date ? [{ date, path: match![1] }] : []
  }).sort((a,b) => b.date.localeCompare(a.date)), [index.data])
  const days = [...new Set(dates.map(row => row.date))]
  const active = selectedDate || days[0]
  return <section id="creator-journal" className="cp-card cp-journal">
    <header className="cp-title"><h2>逐日足迹与笔记</h2><aside><button className="cp-disclosure" aria-expanded={open}
      aria-controls="cp-journal-records" onClick={() => setOpen(!open)}>{open ? '收起记录' : '按日查阅'}<ChevronDown/></button></aside></header>
    {open && <section id="cp-journal-records">
      <header className="cp-journal-filters">
        {index.sources.length > 1 && <label className="cp-source-select">足迹来源 <select value={index.source?.replyNo} onChange={e => { setReply(Number(e.target.value)); onDate('') }}>
          {index.sources.map(s => <option key={s.replyNo} value={s.replyNo}>第 {s.replyNo} 份响应</option>)}</select></label>}
        {days.length > 0 && <label className="cp-source-select">足迹日期（北京时间）<select value={active} onChange={e => onDate(e.target.value)}>
          {selectedDate && !days.includes(selectedDate) && <option value={selectedDate}>{selectedDate}</option>}
          {days.map(date => <option key={date} value={date}>{date}</option>)}</select></label>}
        {days.length > 0 && <small>{days.at(-1)} 至 {days[0]} · {days.length} 个日期</small>}
      </header>
      {index.failed ? <PanelFeedback title="足迹日期加载失败" onRetry={() => void index.retry()}/> : index.loading ? <p role="status" className="cp-loading">正在读取足迹日期…</p>
        : dates.some(row => row.date === active) ? dates.filter(row => row.date === active).map(row => <DayRecords key={row.path} id={id} prefix={row.path} reply={index.source?.replyNo}/>)
        : <DataPlaceholder size="compact" title={selectedDate ? '该日期没有采集到足迹明细' : '暂无已采集逐日记录'} />}
    </section>}
  </section>
}
