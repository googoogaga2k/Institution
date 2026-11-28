import { useNavigate } from '@tanstack/react-router'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { BRAND_NAME, BrandMark } from '@/components/layout/brand-mark'
import { overlaySize } from '@/components/layout/overlay-size'
import { ActionSwapIcon } from '@/components/sign-in/action-swap-icon'
import { BrandPanel } from '@/components/sign-in/brand-panel'
import { Button, IconButton } from '@/components/ui/button'
import { CheckboxInput } from '@/components/ui/checkbox'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { TextInput } from '@/components/ui/input'
import { AppearancePicker } from '@/components/workspace-preferences'
import { lastAccount, signIn, takeRedirect } from '@/lib/session'

export function SignIn() {
  const navigate = useNavigate()
  const [account, setAccount] = useState(() => lastAccount())
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [touched, setTouched] = useState({ account: false, password: false })
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [help, setHelp] = useState<'recovery' | 'access' | null>(null)

  const accountError = touched.account && !account.trim() ? '请输入机构账号' : undefined
  const passwordError = touched.password && !password ? '请输入密码' : undefined
  const closeHelp = (open: boolean) => {
    if (!open) setHelp(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setTouched({ account: true, password: true })
    setFormError('')
    if (!account.trim() || !password) return

    setBusy(true)
    try {
      await signIn(account.trim(), password, remember)
      const target = takeRedirect()
      if (target) window.location.assign(target)
      else await navigate({ to: '/overview' })
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : '登录失败，请稍后重试')
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh grid-cols-1 gap-4 bg-background p-2 md:grid-cols-2">
      <BrandPanel />

      <section className="flex min-w-0 flex-col" aria-labelledby="sign-in-title">
        <header className="flex justify-end p-2">
          <AppearancePicker />
        </header>
        <header className="flex h-16 shrink-0 items-end justify-center gap-2 pb-1 md:hidden">
          <BrandMark className="size-7 dark:invert" />
          <b className="text-xl leading-7 font-bold tracking-tight text-foreground">{BRAND_NAME}</b>
        </header>

        <section className="flex flex-1 items-center justify-center px-6 py-10 md:pt-26">
          <form onSubmit={submit} noValidate className="w-full max-w-85">
            <h1 id="sign-in-title" className="mb-7 text-center text-2xl font-semibold text-foreground">
              机构账号登录
            </h1>

            <TextInput
              label="机构账号"
              size="lg"
              width="100%"
              htmlName="username"
              autoComplete="username"
              autoCapitalize="none"
              hasSpellCheck={false}
              controlClassName="h-12"
              value={account}
              onChange={value => {
                setAccount(value)
                setFormError('')
              }}
              onBlur={() => setTouched(current => ({ ...current, account: true }))}
              status={accountError ? { type: 'error', message: accountError } : undefined}
              isDisabled={busy}
            />

            <section className="relative mt-5">
              <TextInput
                label="密码"
                size="lg"
                width="100%"
                htmlName="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                controlClassName="h-12 pe-12"
                value={password}
                onChange={value => {
                  setPassword(value)
                  setFormError('')
                }}
                onBlur={() => setTouched(current => ({ ...current, password: true }))}
                status={passwordError ? { type: 'error', message: passwordError } : undefined}
                isDisabled={busy}
              />
              <IconButton
                className="absolute end-0 top-6 size-12 text-foreground"
                label={showPassword ? '隐藏密码' : '显示密码'}
                icon={<ActionSwapIcon value={showPassword}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</ActionSwapIcon>}
                variant="ghost"
                onClick={() => setShowPassword(current => !current)}
              />
            </section>

            <button
              className="mt-1.5 cursor-pointer text-xs text-primary hover:underline"
              type="button"
              onClick={() => setHelp('recovery')}
            >
              忘记密码或无法登录
            </button>

            <section className="my-5">
              <CheckboxInput label="记住登录" checked={remember} onChange={setRemember} isDisabled={busy} />
            </section>

            {formError && (
              <p role="alert" className="mb-3 flex items-start gap-1.5 text-sm text-destructive">
                <CircleAlert size={16} className="mt-0.5 shrink-0" />
                {formError}
              </p>
            )}

            <Button
              className="h-12 w-full text-base"
              type="submit"
              label={busy ? '登录中' : '登录'}
              variant="primary"
              size="lg"
              isLoading={busy}
            />
          </form>
        </section>

        <footer className="flex h-16 shrink-0 flex-wrap items-center justify-center gap-x-3 border-t border-border px-4 text-center text-base text-foreground">
          还没有机构账号？
          <button className="cursor-pointer text-primary hover:underline" type="button" onClick={() => setHelp('access')}>
            联系客户经理
          </button>
        </footer>
      </section>

      <Dialog isOpen={help !== null} onOpenChange={closeHelp} width={overlaySize.dialog.compact}>
        <DialogHeader
          title={help === 'recovery' ? '登录帮助' : '开通机构账号'}
          onOpenChange={closeHelp}
          hasDivider
        />
        <p className="px-5 py-5 text-sm text-muted-foreground">
          {help === 'recovery'
            ? '请联系您的客户经理核对账号或重置密码。'
            : '机构账号由客户经理开通。请联系您的客户经理申请。'}
        </p>
      </Dialog>
    </main>
  )
}
