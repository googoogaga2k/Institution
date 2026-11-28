import type { Tone } from '@/data/sentiment-dashboard'

const TONE_COLOR: Record<Tone, string> = {
  positive: 'var(--sentiment-positive)',
  neutral: 'var(--sentiment-neutral)',
  negative: 'var(--sentiment-negative)',
}

function smoothPath(values: number[], width: number, height: number, max: number) {
  const step = width / Math.max(values.length - 1, 1)
  const points = values.map((value, index) => ({ x: index * step, y: height - (value / max) * height }))
  if (points.length < 2) return ''
  let d = `M${points[0].x},${points[0].y}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const current = points[i]
    const next = points[i + 1]
    const midX = (current.x + next.x) / 2
    d += ` C${midX},${current.y} ${midX},${next.y} ${next.x},${next.y}`
  }
  return d
}

/** 舆情声量趋势：正 / 中 / 负三线 + 事件峰值打标（纯展示，无交互）。 */
export function SentimentTrendChart({
  series,
  xLabels,
  yTicks,
  events,
}: {
  series: { key: Tone; label: string; points: number[] }[]
  xLabels: string[]
  yTicks: number[]
  events: { at: number; label: string }[]
}) {
  const width = 800
  const height = 240
  const max = Math.max(...yTicks) || 1
  const positive = series.find(item => item.key === 'positive')
  const areaPath = positive ? `${smoothPath(positive.points, width, height, max)} L${width},${height} L0,${height} Z` : ''

  return (
    <div className="relative min-h-[210px] flex-1">
      <div className="absolute inset-x-0 top-7 bottom-[22px] left-[38px] flex flex-col justify-between">
        {yTicks.map(tick => (
          <i key={tick} className="relative border-t border-dashed border-border">
            <em className="absolute top-[-7px] left-[-38px] w-8 text-right text-[10px] font-normal not-italic text-ink-tertiary tabular-nums">
              {tick.toLocaleString('zh-CN')}
            </em>
          </i>
        ))}
      </div>
      <div className="absolute inset-x-0 top-0 left-[38px] h-[26px]">
        {events.map(event => (
          <span
            key={event.label}
            className="absolute bottom-px rounded-[5px] bg-secondary px-1.5 py-[3px] text-[10px] font-medium whitespace-nowrap text-secondary-foreground shadow-sm"
            style={{
              left: `${(event.at / (xLabels.length - 1)) * 100}%`,
              transform: event.at >= xLabels.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
            }}
          >
            {event.label}
          </span>
        ))}
      </div>
      <div className="absolute inset-x-0 top-7 bottom-[22px] left-[38px]">
        {events.map(event => (
          <i
            key={event.label}
            className="absolute -top-7 bottom-0 border-l border-dashed border-border"
            style={{ left: `${(event.at / (xLabels.length - 1)) * 100}%` }}
            aria-hidden
          />
        ))}
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="size-full">
          <defs>
            <linearGradient id="sentiment-trend-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={TONE_COLOR.positive} stopOpacity="0.3" />
              <stop offset="55%" stopColor={TONE_COLOR.positive} stopOpacity="0.1" />
              <stop offset="100%" stopColor={TONE_COLOR.positive} stopOpacity="0" />
            </linearGradient>
          </defs>
          {areaPath && <path d={areaPath} fill="url(#sentiment-trend-area)" />}
          {series.map(item => (
            <path
              key={item.key}
              d={smoothPath(item.points, width, height, max)}
              fill="none"
              stroke={TONE_COLOR[item.key]}
              strokeWidth={item.key === 'neutral' ? 1.5 : 2.2}
              strokeDasharray={item.key === 'neutral' ? '4 5' : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <div className="absolute inset-x-0 bottom-0 left-[38px] h-[22px]">
        {xLabels.map((label, index) => (
          <span
            key={label}
            className={
              index === xLabels.length - 2
                ? 'absolute top-1 -translate-x-1/2 text-[10.5px] font-semibold whitespace-nowrap text-foreground tabular-nums'
                : 'absolute top-1 -translate-x-1/2 text-[10.5px] whitespace-nowrap text-ink-tertiary tabular-nums'
            }
            style={{ left: `${(index / (xLabels.length - 1)) * 100}%` }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** 情绪构成环形图 + 中心评分。 */
export function SentimentDonut({
  score,
  positive,
  neutral,
  negative,
}: {
  score: number
  positive: number
  neutral: number
  negative: number
}) {
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const total = positive + neutral + negative || 1
  const segments = [
    { value: positive / total, color: TONE_COLOR.positive },
    { value: neutral / total, color: TONE_COLOR.neutral },
    { value: negative / total, color: TONE_COLOR.negative },
  ]
  let offset = 0
  return (
    <div className="relative size-[120px] shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--muted)" strokeWidth="13" />
        {segments.map(segment => {
          const dash = segment.value * circumference
          const circle = (
            <circle
              key={segment.color}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth="13"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
            />
          )
          offset += dash
          return circle
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="text-2xl leading-none font-bold tracking-[-0.8px] tabular-nums">{score}</b>
        <span className="mt-0.5 text-[10px] text-ink-tertiary">综合评分</span>
      </div>
    </div>
  )
}

/** 净值 vs 负面声量双轴对照（两条归一化曲线）。 */
export function SentimentDualLine({ a, b }: { a: number[]; b: number[] }) {
  const width = 340
  const height = 96
  const maxA = Math.max(...a) || 1
  const maxB = Math.max(...b) || 1
  const pathA = smoothPath(a, width, height, maxA)
  const pathB = smoothPath(b, width, height, maxB)
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" aria-hidden>
      <defs>
        <linearGradient id="sentiment-nav-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={width} y1={height - 6} y2={height - 6} stroke="var(--border)" strokeWidth="1" />
      <path d={`${pathA} L${width},${height - 6} L0,${height - 6} Z`} fill="url(#sentiment-nav-area)" />
      <path d={pathA} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" />
      <path d={pathB} fill="none" stroke="var(--destructive)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
