import { Head, Link } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  ChevronRight,
  Heart,
  Sprout,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type AppPagesController from '#controllers/app_pages_controller'
import { AccountCard } from '~/components/account_card'
import { AppShell, SectionHeader } from '~/components/app_shell'
import { EntryRow } from '~/components/entry_row'
import { formatBRL, monthLabel } from '~/lib/format'

type Props = InferPageProps<AppPagesController, 'dashboard'>

const ACTIONS: { label: string; icon: LucideIcon }[] = [
  { label: 'Aporte', icon: ArrowDownLeft },
  { label: 'Rendimento', icon: Sprout },
  { label: 'Saque', icon: ArrowUpRight },
  { label: 'Fechar mês', icon: CalendarCheck },
]

export default function Painel({ totalCents, accounts, goal, recentEntries }: Props) {
  return (
    <AppShell>
      <Head title="Painel" />

      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted">Total guardado</p>
          <p className="mt-1 text-[34px] leading-tight font-bold tracking-tight tabular-nums">
            {formatBRL(totalCents)}
          </p>
        </div>
        <div className="flex pt-1" aria-label="Casal: você e seu par">
          <span className="flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-brand text-sm font-bold">
            P
          </span>
          <span className="-ml-3 flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-surface-2 text-accent-soft">
            <Heart className="size-4" fill="currentColor" aria-hidden />
          </span>
        </div>
      </header>

      <section aria-label="Meta" className="mt-4">
        <div className="flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-valuenow={goal.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={goal.title}
          >
            <div className="h-full rounded-full bg-brand" style={{ width: `${goal.percent}%` }} />
          </div>
          <span className="text-sm font-semibold tabular-nums">{goal.percent}%</span>
        </div>
        <p className="mt-2 text-xs text-muted">
          {goal.title}: faltam{' '}
          <span className="font-medium text-ink">{formatBRL(goal.remainingCents)}</span> ·{' '}
          <span className="font-medium text-ink">{formatBRL(goal.monthlyNeededCents)}</span>/mês até{' '}
          {monthLabel(goal.targetMonth)}
        </p>
      </section>

      <AccountCarousel accounts={accounts} />

      <section aria-label="Ações rápidas" className="mt-7 grid grid-cols-4 gap-2">
        {ACTIONS.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            className="group flex flex-col items-center gap-2 text-xs font-medium text-muted hover:text-ink"
          >
            <span className="flex size-14 items-center justify-center rounded-full border border-line bg-surface-2 text-ink transition-colors group-hover:border-accent/60">
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
          </button>
        ))}
      </section>

      <section className="mt-8">
        <SectionHeader
          title="Lançamentos"
          action={
            <Link
              href="/evolucao"
              className="flex items-center gap-0.5 text-xs font-medium text-muted hover:text-ink"
            >
              Ver todos <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <ul>
          {recentEntries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </ul>
      </section>
    </AppShell>
  )
}

function AccountCarousel({ accounts }: { accounts: Props['accounts'] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  function handleScroll() {
    const track = trackRef.current
    const first = track?.firstElementChild as HTMLElement | null
    if (!track || !first) return
    const step = first.offsetWidth + 12
    setActive(Math.round(track.scrollLeft / step))
  }

  return (
    <section aria-label="Contas" className="mt-6">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="scrollbar-none -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5"
      >
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} className="w-[82%] shrink-0 snap-start" />
        ))}
      </div>
      <div className="mt-1 flex justify-center">
        {accounts.map((account, index) => (
          <button
            key={account.id}
            type="button"
            aria-label={`Ver ${account.name}`}
            aria-current={index === active ? 'true' : undefined}
            onClick={() => {
              trackRef.current?.children[index]?.scrollIntoView({
                behavior: 'smooth',
                inline: 'start',
                block: 'nearest',
              })
            }}
            className="flex h-6 items-center px-[3px]"
          >
            <span
              className={`h-1.5 rounded-full transition-all ${
                index === active ? 'w-4 bg-ink' : 'w-1.5 bg-line'
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  )
}
