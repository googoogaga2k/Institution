import { useEffect, useState, useSyncExternalStore } from 'react'
import { dataTableLink } from '@/components/layout/data-page'
import type { Delivery, FileAsset } from '@/lib/requirement-api'
import { session } from '@/lib/session'

export function safeLink(value: string | null) {
  if (!value) return undefined
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

const previewTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  txt: 'text/plain',
}

async function loadAsset(asset: FileAsset, preview: boolean, signal?: AbortSignal) {
  const token = session.get()?.token
  if (!token || !/^\/portal\/pc\/requirements\/\d+\/assets\/\d+$/.test(asset.path)) throw new Error('文件不可用')
  const response = await fetch(asset.path + (preview ? '?preview=true' : ''), {
    headers: { Authorization: 'Bearer ' + token },
    signal,
    cache: 'no-store',
  })
  if (!response.ok || response.headers.get('Content-Type')?.includes('application/json')) throw new Error('文件已不可用或权限已变更')
  return response.blob()
}

function ProtectedAsset({ asset, canExport }: { asset: FileAsset; canExport: boolean }) {
  const mime = previewTypes[asset.name.split('.').pop()?.toLowerCase() || '']
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    setError('')
    setUrl('')
    if (mime) {
      loadAsset(asset, true, controller.signal)
        .then(blob => {
          if (controller.signal.aborted) return
          objectUrl = URL.createObjectURL(blob.slice(0, blob.size, mime))
          setUrl(objectUrl)
        })
        .catch(() => {
          if (!controller.signal.aborted) setError('预览加载失败')
        })
    }
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [asset.path, asset.name, mime, attempt])
  async function download() {
    setBusy(true)
    setError('')
    try {
      const nextUrl = URL.createObjectURL(await loadAsset(asset, false))
      const link = document.createElement('a')
      link.href = nextUrl
      link.download = asset.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(nextUrl), 1000)
    } catch {
      setError('文件未下载，请检查权限后重试')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="space-y-1.5" id={'asset-' + asset.id}>
      {url &&
        (mime.startsWith('image/') ? (
          <a href={url} target="_blank" rel="noreferrer">
            <img src={url} alt={asset.name} className="max-h-80 rounded-lg object-contain" />
          </a>
        ) : mime.startsWith('video/') ? (
          <video src={url} controls className="max-h-80 max-w-full" />
        ) : mime.startsWith('audio/') ? (
          <audio src={url} controls />
        ) : (
          <iframe sandbox="" src={url} title={asset.name} className="h-48 w-full" />
        ))}
      {canExport ? (
        <button className={dataTableLink} disabled={busy} onClick={download}>
          下载 {asset.name}
        </button>
      ) : (
        <p className="text-sm">{asset.name}</p>
      )}
      {error && (
        <p role="alert" className="text-sm">
          {error}{' '}
          {mime && (
            <button onClick={() => retry(v => v + 1)} className={dataTableLink}>
              重新预览
            </button>
          )}
        </p>
      )}
    </section>
  )
}

export function DeliveryPreview({ delivery }: { delivery: Pick<Delivery, 'body' | 'files' | 'title'> }) {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {delivery.body && <p className="max-w-prose whitespace-pre-wrap break-words text-sm leading-7">{delivery.body}</p>}
      {delivery.files.map(file => (
        <ProtectedAsset key={account?.id + '-' + file.path} asset={file} canExport={!!account?.export} />
      ))}
    </div>
  )
}
