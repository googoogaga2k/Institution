import { format, parseISO } from 'date-fns'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Calendar, type CalendarDayButtonProps } from '@/components/ui/calendar'
import { Tooltip } from '@/components/ui/tooltip'
import './month-heatmap.css'

export type MonthHeatmapDay = {
  date: string
  label: string
  level: 0 | 1 | 2 | 3 | 4
  count: number
  amount?: string
  markers?: ReactNode
  tooltip?: ReactNode
}

const HeatmapContext = createContext<{
  days: ReadonlyMap<string, MonthHeatmapDay>
  highlightedDate: string | null
  controls: string
  tooltipClassName?: string
} | null>(null)

function HeatmapDayButton({ day, modifiers, ...buttonProps }: CalendarDayButtonProps) {
  const heatmap = useContext(HeatmapContext)
  const date = format(day.date, 'yyyy-MM-dd')
  const record = heatmap?.days.get(date)
  const disabled = modifiers.disabled || modifiers.outside
  const count = disabled ? 0 : record?.count ?? 0
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (modifiers.focused) buttonRef.current?.focus()
  }, [modifiers.focused])

  const button = <button {...buttonProps} ref={buttonRef} type="button" disabled={disabled}
    data-date={date} data-level={disabled ? 0 : record?.level ?? 0}
    data-highlighted={heatmap?.highlightedDate === date || undefined}
    aria-controls={disabled ? undefined : heatmap?.controls}
    aria-label={disabled ? buttonProps['aria-label'] : record?.label ?? buttonProps['aria-label']}
    aria-pressed={disabled ? undefined : !!modifiers.selected}>
    <span className="month-heatmap-day-top">
      <time dateTime={date}>{day.date.getDate()}</time>
      {count > 0 && <span className="month-heatmap-count">{count}<span>笔</span></span>}
    </span>
    {count > 0 && <span className="month-heatmap-day-bottom">
      <span className="month-heatmap-markers" aria-hidden="true">{record?.markers}</span>
      {record?.amount && <span className="month-heatmap-amount">{record.amount}</span>}
    </span>}
  </button>

  return disabled ? button : <Tooltip content={record?.tooltip} className={heatmap?.tooltipClassName}>{button}</Tooltip>
}

export function MonthHeatmap({ from, through, days, selectedDate, highlightedDate, controls, onSelect, tooltipClassName }: {
  from: string
  through: string
  days: MonthHeatmapDay[]
  selectedDate: string | null
  highlightedDate: string | null
  controls: string
  onSelect: (date: string) => void
  tooltipClassName?: string
}) {
  const first = from.slice(0, 7)
  const last = through.slice(0, 7)
  const [month, setMonth] = useState('')
  const visibleMonth = month >= first && month <= last ? month : selectedDate?.slice(0, 7) || last

  return <HeatmapContext.Provider value={{ days: new Map(days.map(day => [day.date, day])), highlightedDate, controls, tooltipClassName }}>
    <Calendar
      className="month-heatmap"
      classNames={{
        months: 'month-heatmap-months',
        month: 'month-heatmap-month',
        month_caption: 'month-heatmap-caption',
        caption_label: 'month-heatmap-caption-label',
        nav: 'month-heatmap-nav',
        button_previous: 'month-heatmap-nav-button',
        button_next: 'month-heatmap-nav-button',
        month_grid: 'month-heatmap-grid',
        weekdays: 'month-heatmap-weekdays',
        weekday: 'month-heatmap-heading',
        weeks: 'month-heatmap-weeks',
        week: 'month-heatmap-week',
        day: 'month-heatmap-cell',
        day_button: 'month-heatmap-day',
        today: 'month-heatmap-today',
        disabled: 'month-heatmap-disabled',
        outside: 'month-heatmap-outside',
      }}
      aria-label="基金操作月历"
      mode="single"
      month={parseISO(visibleMonth + '-01')}
      startMonth={parseISO(first + '-01')}
      endMonth={parseISO(last + '-01')}
      onMonthChange={date => setMonth(format(date, 'yyyy-MM'))}
      disabled={date => {
        const key = format(date, 'yyyy-MM-dd')
        return key < from || key > through || key.slice(0, 7) !== visibleMonth
      }}
      selected={selectedDate ? parseISO(selectedDate) : undefined}
      onSelect={(_, date) => onSelect(format(date, 'yyyy-MM-dd'))}
      weekStartsOn={1}
      formatters={{ formatWeekdayName: date => '周' + '日一二三四五六'[date.getDay()] }}
      labels={{ labelPrevious: () => '上个月', labelNext: () => '下个月' }}
      components={{ DayButton: HeatmapDayButton }}
    />
  </HeatmapContext.Provider>
}

export function MonthHeatmapScale() {
  return <span className="month-heatmap-scale" aria-label="操作笔数由少到多">
    少{[0, 1, 2, 3, 4].map(level => <i className="month-heatmap-swatch" data-level={level} aria-hidden="true" key={level} />)}多
  </span>
}
