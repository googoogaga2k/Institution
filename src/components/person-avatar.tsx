import { useState } from 'react'

export function PersonAvatar({ name, src }: { name: string; src?: string | null }) {
  const [failed, setFailed] = useState(false)
  const validSrc = src && !failed ? src : null

  if (validSrc) {
    return (
      <img
        src={validSrc}
        alt={`${name}的头像`}
        onError={() => setFailed(true)}
        className="size-9 shrink-0 rounded-full border border-border/70 bg-muted object-cover"
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={`${name}的默认头像`}
      className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-muted text-ink-tertiary"
    >
      <svg viewBox="0 0 36 36" fill="none" className="size-full" aria-hidden="true">
        <circle cx="18" cy="14" r="5.5" fill="currentColor" fillOpacity="0.85" />
        <path
          d="M7.5 31c1.2-5.4 5.4-8.5 10.5-8.5s9.3 3.1 10.5 8.5"
          fill="currentColor"
          fillOpacity="0.65"
        />
      </svg>
    </span>
  )
}
