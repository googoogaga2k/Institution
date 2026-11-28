import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { useCreatorFields } from '@/lib/creator-collection'
import { EMPTY } from '@/lib/format'

const measures = [
  ['买入', 'buyCount'], ['卖出', 'sellCount'], ['定投', 'autoInvestBuyCount'],
  ['转换转入', 'convertInCount'], ['转换转出', 'convertOutCount'], ['笔记', 'noteCount'],
] as const
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

export function CreatorCalendar({ id, onReadDay }: { id: string; onReadDay: (date: string) => void }) {
  const [reply, setReply] = useState<number>()
  const calendar = useCreatorFields(id, 'queryCalendar', '/calendarList', true, reply)
  const tree = calendar.data
  const months = (tree?.children('/calendarList') ?? []).flatMap(path => {
    const key = tree?.text(path + '/date')
    if (!key || !/^\d{4}(0[1-9]|1[0-2])$/.test(key)) return []
    return [{ key, year: Number(key.slice(0, 4)), month: Number(key.slice(4)), path }]
  }).sort((a,b) => a.key.localeCompare(b.key))

  const [selectedMonth, setMonth] = useState('')
  const [selected, setDay] = useState<number>()
  const active = months.find(month => month.key === selectedMonth) ?? months.at(-1)
  const observed = new Map((tree?.children(active?.path + '/days') ?? []).map(path => [Number(path.split('/').at(-1)), path]))
  const day = (selected && observed.has(selected) ? selected : undefined) ?? Math.max(...observed.keys())
  const datePath = observed.get(day)
  const monthIndex = active ? months.indexOf(active) : -1
  const monthLabel = active ? active.year + '年' + active.month + '月' : ''
  const count = active ? new Date(Date.UTC(active.year, active.month, 0)).getUTCDate() : 0
  const offset = active ? (new Date(Date.UTC(active.year, active.month - 1, 1)).getUTCDay() + 6) % 7 : 0

  function move(index: number) {
    const month = months[index]
    if (month) { setMonth(month.key); setDay(undefined) }
  }

  return <article className="cp-calendar cp-card" id="creator-calendar" aria-labelledby="creator-calendar-title">
    <header className="cp-title"><h2 id="creator-calendar-title">交易日历</h2><aside><small>北京时间</small></aside></header>
    {calendar.sources.length > 1 && <label className="cp-source-select">日历来源 <select value={calendar.source?.replyNo}
      onChange={e => { setReply(Number(e.target.value)); setMonth(''); setDay(undefined) }}>
      {calendar.sources.map(s => <option value={s.replyNo} key={s.replyNo}>第 {s.replyNo} 份响应</option>)}
    </select></label>}
    {calendar.failed ? <PanelFeedback title="交易日历加载失败" onRetry={() => void calendar.retry()} />
      : calendar.loading ? <p className="cp-loading" role="status">正在读取交易日历…</p>
      : !active ? <DataPlaceholder size="compact" title="暂无已采集交易日历" /> : <>
        <header className="cp-month"><h3>{monthLabel}</h3><nav aria-label="切换交易月份">
          <button type="button" aria-label="上一个已采集月份" disabled={monthIndex < 1} onClick={() => move(monthIndex - 1)}><ChevronLeft/></button>
          <button type="button" aria-label="下一个已采集月份" disabled={monthIndex >= months.length - 1} onClick={() => move(monthIndex + 1)}><ChevronRight/></button>
        </nav></header>
        <section className="cp-month-grid" aria-label={monthLabel + '已采集日期'}>
          {weekdays.map(d => <small key={d} aria-label={'星期' + d}>{d}</small>)}
          {Array.from({length: offset}, (_,i) => <i key={'empty' + i} aria-hidden="true"/>)}
          {Array.from({length: count}, (_,i) => {
            const n = i + 1, path = observed.get(n)
            const hasActivity = path && measures.some(([, key]) => (tree?.number(path + '/' + key) ?? 0) > 0)
            return path ? <button key={n} type="button" data-active={hasActivity || undefined} aria-pressed={day === n}
              aria-label={monthLabel + n + '日'} onClick={() => setDay(n)}>{n}</button>
              : <time key={n} aria-label={monthLabel + n + '日无采集记录'}>{n}</time>
          })}
        </section>
        {datePath && <section className="cp-day-detail" aria-live="polite" aria-label="选中日期的操作">
          <header><h4>{active.month} 月 {day} 日</h4><button className="cp-text-action" onClick={() => onReadDay(active.key.slice(0,4) + '-' + active.key.slice(4) + '-' + String(day).padStart(2,'0'))}>查看当日足迹<ChevronRight/></button></header><dl>{measures.map(([label, key]) =>
            <section key={key}><dt>{label}</dt><dd>{tree?.number(datePath + '/' + key) ?? EMPTY}</dd></section>)}</dl>
        </section>}
      </>}
  </article>
}
