import { Link } from '@tanstack/react-router'
import { BriefcaseBusiness, ClipboardList, UserRound, Users } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { PersonAvatar } from '@/components/person-avatar'
import { session } from '@/lib/session'
import { cn } from '@/lib/utils'

export const accountSections = [
  { key: 'products', label: '本公司基金', icon: BriefcaseBusiness },
  { key: 'orders', label: '我的委托', icon: ClipboardList },
  { key: 'suppliers', label: '可接单达人', icon: Users },
  { key: 'profile', label: '账号设置', icon: UserRound },
] as const

export function AccountLayout({ active, children }: { active: string; children: ReactNode }) {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const company = account?.customerShortName || account?.customerName
  return (
    <section className="grid min-h-full gap-4 py-3 sm:gap-5 sm:py-5 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-6 print:block">
      <aside className="min-w-0 space-y-3 print:hidden">
        <div className="rounded-xl border border-border bg-card p-3.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <PersonAvatar name={account?.name || company || '我'} src={account?.avatar} />
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-semibold text-foreground">{account?.name || '个人中心'}</strong>
              {company && (
                <div className="mt-0.5 truncate text-xs text-foreground/72">
                  <FundCompanyIdentity name={company} />
                </div>
              )}
            </div>
          </div>
        </div>

        <nav
          aria-label="个人中心导航"
          className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1.5 shadow-xs max-lg:scroll-fade-x lg:flex-col lg:p-2"
        >
          {accountSections.map(({ key, label, icon: Icon }) => {
            const destination =
              key === 'products'
                ? { to: '/account/products' as const }
                : { to: '/account' as const, search: { view: key } }
            const selected = active === key
            return (
              <Link
                key={key}
                {...destination}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                  selected
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span>{label}</span>
              </Link>
            )
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  )
}
