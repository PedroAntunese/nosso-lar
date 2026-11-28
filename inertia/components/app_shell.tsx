import { Link, usePage } from '@inertiajs/react'
import { ChartSpline, ChevronLeft, House, Sofa, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { OfflineBanner } from '~/components/offline_banner'

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/', label: 'Painel', icon: House },
  { href: '/contas', label: 'Contas', icon: Wallet },
  { href: '/evolucao', label: 'Evolução', icon: ChartSpline },
  { href: '/comodos', label: 'Cômodos', icon: Sofa },
]

/** Coluna do app (largura de celular) com a barra de navegação inferior. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-[430px] bg-canvas pb-28 md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-[40px] md:border md:border-line">
      <OfflineBanner />
      <main className="px-5 pt-[max(env(safe-area-inset-top),1.5rem)]">{children}</main>
      <BottomNav />
    </div>
  )
}

function BottomNav() {
  const { url } = usePage()
  const path = url.split('?')[0]

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[430px]"
    >
      <ul className="grid grid-cols-4 rounded-t-[28px] border-t border-line bg-surface/95 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 backdrop-blur md:border-x">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 flex-col items-center gap-1 rounded-2xl py-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function ScreenHeader({
  title,
  backHref,
  action,
}: {
  title: string
  backHref?: string
  action?: ReactNode
}) {
  return (
    <header className="mb-6 grid grid-cols-[44px_1fr_44px] items-center">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Voltar"
          className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-surface-2"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
      ) : (
        <span />
      )}
      <h1 className="text-center text-[17px] font-semibold">{title}</h1>
      <div className="flex justify-end">{action}</div>
    </header>
  )
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {action}
    </div>
  )
}
