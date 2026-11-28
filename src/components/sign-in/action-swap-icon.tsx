import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { EASE_OUT, SPRING_SWAP } from '@/lib/ease'

// 改编自 beUI 的 Action Swap Blur（MIT）
// https://beui.dev/components/motion/action-swap
const blurred = { opacity: 0, scale: 0.25, filter: 'blur(2px)' }
const clear = { opacity: 1, scale: 1, filter: 'blur(0px)' }

export function ActionSwapIcon({ value, children }: { value: boolean; children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return children

  return (
    <i aria-hidden="true" className="relative inline-grid shrink-0 place-items-center overflow-hidden">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.i
          key={String(value)}
          className="col-start-1 row-start-1 inline-flex items-center justify-center"
          initial={blurred}
          animate={{ ...clear, transition: SPRING_SWAP }}
          exit={{ ...blurred, transition: { duration: 0.16, ease: EASE_OUT } }}
        >
          {children}
        </motion.i>
      </AnimatePresence>
    </i>
  )
}
