import { useCallback, useLayoutEffect, useRef, useState, type ChangeEvent, type CompositionEvent } from 'react'
import { SEARCH_DEBOUNCE_MS } from '@/lib/query-params'

export function useKeywordInput(value: string, onCommit: (query: string) => void) {
  const [draft, setDraft] = useState(value)
  const composing = useRef(false)
  const committed = useRef(value)
  const callback = useRef(onCommit)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = undefined
  }, [])

  useLayoutEffect(() => {
    callback.current = onCommit
  }, [onCommit])

  useLayoutEffect(() => {
    // URL 回写确认上一条查询时，新一轮输入可能已经开始。
    if (value === committed.current) return
    cancel()
    committed.current = value
    setDraft(value)
  }, [value, cancel])

  useLayoutEffect(() => cancel, [cancel])

  const reset = useCallback(() => {
    cancel()
    composing.current = false
    committed.current = ''
    setDraft('')
  }, [cancel])

  const commit = (next: string) => {
    cancel()
    const query = next.trim()
    if (query === committed.current) return
    committed.current = query
    callback.current(query)
  }

  const queue = (next: string) => {
    cancel()
    if (next === '') commit(next)
    else if (next.trim() !== committed.current) timer.current = setTimeout(() => commit(next), SEARCH_DEBOUNCE_MS)
  }

  return {
    value: draft,
    composing,
    reset,
    submit: () => {
      if (!composing.current) commit(draft)
    },
    onChange: (next: string, event?: ChangeEvent<HTMLInputElement>) => {
      setDraft(next)
      if (composing.current || (event?.nativeEvent as InputEvent | undefined)?.isComposing) return
      queue(next)
    },
    onCompositionStart: () => {
      composing.current = true
      cancel()
    },
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
      composing.current = false
      const next = event.currentTarget.value
      setDraft(next)
      queue(next)
    },
  }
}
