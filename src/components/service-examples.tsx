import { useState } from 'react'
import { useLightbox } from '@/components/ui/lightbox'
import catalog from '@/lib/service-examples.json'

type Example = (typeof catalog)[keyof typeof catalog][number]
const examplesByService: Record<string, Example[]> = catalog

function asset(id: string, suffix: string) {
  return import.meta.env.BASE_URL + 'service-examples/' + id + suffix
}

function SampleMedia({ example }: { example: Example }) {
  const pages = ['封面', '内页'].map((label, index) => ({
    src: asset(example.id, index === 0 ? '.webp' : '-inside.webp'),
    alt: example.title + ' · ' + label,
    caption: example.format + ' · ' + label,
  }))
  const viewer = useLightbox({ media: pages, hasZoom: true })

  if (example.kind === 'video') {
    return (
      <figure className="grid place-items-center overflow-hidden rounded-xl bg-muted/60 py-4 sm:py-6">
        <video
          src={asset(example.id, '.mp4')}
          poster={pages[0].src}
          aria-label={example.title}
          controls
          playsInline
          preload="metadata"
          className="aspect-3/4 h-80 max-w-full rounded-md bg-black shadow-sm sm:h-96"
        />
      </figure>
    )
  }

  return (
    <figure className="grid grid-cols-2 items-center gap-2 rounded-xl bg-muted/60 px-3 py-7 sm:gap-4 sm:px-7 sm:py-9">
      {pages.map((page, index) => (
        <button
          key={page.src}
          onClick={() => viewer.open(index)}
          type="button"
          aria-label={'放大' + page.alt}
          className="group cursor-zoom-in rounded-sm focus-visible:outline-2"
        >
          <img
            src={page.src}
            alt={page.alt}
            width={960}
            height={1280}
            className="aspect-3/4 w-full rounded-sm shadow-md motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
          />
        </button>
      ))}
      {viewer.element}
    </figure>
  )
}

export function ServiceExamples({ serviceId }: { serviceId: string }) {
  const examples = examplesByService[serviceId]
  const [index, setIndex] = useState(0)
  if (!examples?.length) return null
  const current = examples[index]

  return (
    <section id="service-examples" aria-label="交付样例" className="min-w-0 scroll-mt-20">
      <SampleMedia key={current.id} example={current} />
      <p className="mt-4 text-sm font-medium">交付样例</p>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:gap-3">
        {examples.map((example, i) => (
          <li key={example.id} className="min-w-0">
            <button
              type="button"
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
              className="flex h-full w-full items-center gap-2 rounded-lg border border-border bg-card p-2 text-left shadow-2xs transition-colors hover:bg-muted/40 focus-visible:outline-2 aria-pressed:border-foreground sm:gap-3"
            >
              <img src={asset(example.id, '.webp')} width={36} height={48} alt="" className="aspect-3/4 w-8 shrink-0 rounded-sm sm:w-9" />
              <span className="min-w-0">
                <strong className="block text-sm leading-snug font-medium">{example.title}</strong>
                <small className="mt-1 block text-xs text-muted-foreground">
                  {example.platform} · {example.format}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
