import { Pause, Play } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { BRAND_NAME, BrandMark } from '@/components/layout/brand-mark'
import { IconButton } from '@/components/ui/button'
import { ActionSwapIcon } from './action-swap-icon'

const MEDIA_BASE = import.meta.env.BASE_URL

export function BrandPanel() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduceMotion = useReducedMotion()
  const [playbackPreference, setPlaybackPreference] = useState<boolean>()
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const desktop = window.matchMedia('(min-width: 48rem)')
    const syncPlayback = () => {
      if (desktop.matches && (playbackPreference ?? !reduceMotion)) {
        void video.play().catch(() => {})
      } else {
        video.pause()
      }
    }

    syncPlayback()
    desktop.addEventListener('change', syncPlayback)
    return () => desktop.removeEventListener('change', syncPlayback)
  }, [playbackPreference, reduceMotion])

  return (
    <aside className="relative isolate hidden overflow-hidden rounded-xl bg-secondary shadow-md md:block" aria-label="品牌视频">
      <video
        ref={videoRef}
        className="absolute inset-0 size-full object-cover"
        src={`${MEDIA_BASE}sign-in-neon.mp4`}
        poster={`${MEDIA_BASE}sign-in-neon.webp`}
        preload="none"
        muted
        loop
        playsInline
        aria-hidden="true"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setPlaying(false)}
      />
      <p className="relative mt-14 flex items-center justify-center gap-3 px-6 text-2xl font-semibold text-white lg:mt-19">
        <BrandMark className="size-7 invert lg:size-9" />
        {BRAND_NAME}
      </p>
      <IconButton
        className="absolute end-6 bottom-6 rounded-lg bg-black/30 text-white hover:bg-black/50"
        label={playing ? '暂停背景视频' : '播放背景视频'}
        size="sm"
        variant="ghost"
        icon={<ActionSwapIcon value={playing}>{playing ? <Pause size={16} /> : <Play size={16} />}</ActionSwapIcon>}
        onClick={() => {
          const video = videoRef.current
          if (!video) return

          const shouldPlay = video.paused
          setPlaybackPreference(shouldPlay)
          if (shouldPlay) void video.play().catch(() => {})
          else video.pause()
        }}
      />
    </aside>
  )
}
