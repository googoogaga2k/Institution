import { useEffect, useState } from 'react'

/**
 * 输入防抖：值在停止变化 delay 毫秒后才更新。
 *
 * <p>⌘K 搜索这类「随输入取数」的输入框必须防抖，否则每敲一个字就发一次请求。
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}
