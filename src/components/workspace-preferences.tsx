import { Laptop, Moon, Sun, WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Selector } from '@/components/ui/select'
import { setAppearance, useAppearance } from '@/lib/appearance'

const options = [
  { value: 'system', label: '跟随系统', icon: Laptop },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
] as const

export function AppearancePicker() {
  const value = useAppearance()
  const { icon: Icon } = options.find(option => option.value === value)!
  return (
    <Selector
      label="外观"
      isLabelHidden
      size="sm"
      variant="ghost"
      value={value}
      options={options.map(({ value, label }) => ({ value, label }))}
      width="auto"
      renderValue={() => <Icon aria-hidden className="size-4" />}
      onChange={next => {
        if (next === 'system' || next === 'light' || next === 'dark') setAppearance(next)
      }}
    />
  )
}

function listen(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

export function NetworkStatus() {
  const online = useSyncExternalStore(listen, () => navigator.onLine)
  return online ? null : (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-border bg-pending px-3 py-1.5 text-xs text-pending-foreground"
    >
      <WifiOff aria-hidden className="size-3.5" />
      当前离线，联网后将恢复数据更新
    </div>
  )
}
