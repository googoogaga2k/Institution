import { Link, useRouter } from '@tanstack/react-router'
import { RotateCw } from 'lucide-react'
import { StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function RouteError({ error, reset }: { error: unknown; reset?: () => void }) {
  const router = useRouter()
  const message = error instanceof Error ? error.message : String(error ?? '')
  const isDev = import.meta.env.DEV

  return (
    <div className="min-h-full bg-background">
      <div className="mx-auto flex w-full max-w-[var(--app-max)] flex-col items-start px-[var(--app-gutter)] pt-[16vh]">
        <div className="flex items-center gap-2">
          <StatusDot variant="error" label="渲染失败" />
          <span className="text-sm font-medium">这一页没能渲染出来</span>
        </div>
        <p className="mt-2 max-w-[520px] text-xs leading-relaxed text-muted-foreground">
          可以重试当前页，或返回经营概览。
        </p>

        {isDev && message ? (
          <pre className="mt-3 max-h-[180px] w-full max-w-[720px] overflow-auto rounded-lg border border-border bg-muted/50 px-3 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
            {message}
          </pre>
        ) : null}

        <div className="mt-4 flex items-center gap-2">
          <Button
            label="重试"
            size="sm"
            variant="secondary"
            icon={<RotateCw className="size-3.5" aria-hidden />}
            onClick={() => {
              if (reset) reset()
              else void router.invalidate()
            }}
          />
          <Button asChild size="sm" variant="ghost">
            <Link to="/overview">回到经营概览</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

export function RouteNotFound() {
  const path = typeof window === 'undefined' ? '' : window.location.pathname
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex w-full max-w-[var(--app-max)] flex-col items-start px-[var(--app-gutter)] pt-[16vh]">
        <div className="flex items-center gap-2">
          <StatusDot variant="neutral" label="页面不存在" />
          <span className="text-sm font-medium">没有这个页面</span>
        </div>
        <p className="mt-2 max-w-[520px] text-xs leading-relaxed text-muted-foreground">
          地址 <span className="font-mono tabular">{path}</span> 不在机构端里。链接可能来自旧版本，或者被手工改过。
        </p>
        <div className="mt-4 flex items-center gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link to="/overview">回到经营概览</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
