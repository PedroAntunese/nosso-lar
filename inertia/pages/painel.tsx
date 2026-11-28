import { Head, Link } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  ChevronRight,
  CircleCheck,
  Sofa,
  Sprout,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type DashboardController from '#controllers/dashboard_controller'
import { AccountMenu } from '~/components/account_menu'
import { ACCOUNT_GRADIENTS, AccountCard } from '~/components/account_card'
import { AppShell, SectionHeader } from '~/components/app_shell'
import { EntryRow } from '~/components/entry_row'
import { EntrySheet, type SheetTarget } from '~/components/entry_sheet'
import { GOAL_TITLE, GoalSentence } from '~/components/goal_summary'
import { PendingClosuresSheet } from '~/components/pending_closures_sheet'
import { ProgressBar } from '~/components/progress_bar'
import { formatBRL, monthLabel } from '~/lib/format'

type Props = InferPageProps<DashboardController, 'index'>

const ACTIONS: { label: string; icon: LucideIcon; type?: 'deposit' | 'yield' | 'withdrawal' }[] = [
  { label: 'Aporte', icon: ArrowDownLeft, type: 'deposit' },
  { label: 'Rendimento', icon: Sprout, type: 'yield' },
  { label: 'Saque', icon: ArrowUpRight, type: 'withdrawal' },
  { label: 'Fechar mês', icon: CalendarCheck },
]

export default function Painel({
  totalCents,
  accounts,
  goal,
  pendingClosures,
  rooms,
  recentEntries,
}: Props) {
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const [closingOpen, setClosingOpen] = useState(false)
  const closeClosing = useCallback(() => setClosingOpen(false), [])
  const noAccounts = accounts.length === 0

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
        <AccountMenu />
      </header>

      {goal ? (
        <Link
          href="/meta"
          aria-label="Editar a meta do apartamento"
          className="-mx-2 mt-2 block rounded-2xl px-2 py-2 hover:bg-surface"
        >
          <div className="flex items-center gap-3">
            <ProgressBar percent={goal.projection.percent} label={GOAL_TITLE} />
            <span className="text-sm font-semibold tabular-nums">{goal.projection.percent}%</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            <GoalSentence projection={goal.projection} targetMonth={goal.targetMonth} />
          </p>
        </Link>
      ) : (
        <Link
          href="/meta"
          className="mt-3 flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-dashed border-line px-4 py-3 hover:border-accent/60"
        >
          <span>
            <span className="block text-sm font-semibold">Defina a meta do apartamento</span>
            <span className="block text-xs text-muted">
              Veja quanto falta e quanto guardar por mês.
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
        </Link>
      )}

      {noAccounts ? (
        <Link
          href="/contas/nova"
          data-needs-online
          className="mt-6 flex h-32 flex-col items-center justify-center gap-1 rounded-3xl border border-dashed border-line text-center hover:border-accent/60"
        >
          <span className="text-sm font-semibold">Crie sua primeira conta</span>
          <span className="text-xs text-muted">Depois é só lançar aportes e rendimentos.</span>
        </Link>
      ) : (
        <AccountCarousel accounts={accounts} />
      )}

      <section aria-label="Ações rápidas" className="mt-7 grid grid-cols-4 gap-2">
        {ACTIONS.map(({ label, icon: Icon, type }) => (
          <button
            key={label}
            type="button"
            data-needs-online
            disabled={Boolean(type) && noAccounts}
            onClick={type ? () => setSheet({ type }) : () => setClosingOpen(true)}
            className="group flex flex-col items-center gap-2 text-xs font-medium text-muted hover:text-ink disabled:opacity-40"
          >
            <span className="relative flex size-14 items-center justify-center rounded-full border border-line bg-surface-2 text-ink transition-colors group-hover:border-accent/60">
              <Icon className="size-5" aria-hidden />
              {!type && pendingClosures.length > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-canvas"
                >
                  {pendingClosures.length}
                </span>
              )}
            </span>
            {label}
            {!type && pendingClosures.length > 0 && (
              <span className="sr-only">
                {' '}
                ({pendingClosures.length} {pendingClosures.length === 1 ? 'pendente' : 'pendentes'})
              </span>
            )}
          </button>
        ))}
      </section>

      {pendingClosures.length > 0 && (
        <section aria-label="Pendências" className="mt-8">
          <SectionHeader title="Pendências" />
          <ul className="flex flex-col gap-2">
            {pendingClosures.map((item) => (
              <li key={item.accountId}>
                <Link
                  href={`/contas/${item.accountId}/fechar/${item.month}`}
                  className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface p-3 hover:ring-1 hover:ring-accent/60"
                >
                  <span
                    aria-hidden
                    className={`size-9 shrink-0 rounded-full ${ACCOUNT_GRADIENTS[item.color]}`}
                  />
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    Fechar {monthLabel(item.month)} de {item.accountName}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RoomsBlock rooms={rooms} />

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
        {recentEntries.length === 0 ? (
          <p className="text-sm text-muted">Nenhum lançamento ainda.</p>
        ) : (
          <ul>
            {recentEntries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      {sheet && <EntrySheet target={sheet} accounts={accounts} onClose={closeSheet} />}
      {closingOpen && <PendingClosuresSheet pending={pendingClosures} onClose={closeClosing} />}
    </AppShell>
  )
}

function RoomsBlock({ rooms }: { rooms: Props['rooms'] }) {
  const { progress, pendingHigh } = rooms

  return (
    <section aria-label="Cômodos" className="mt-8">
      <SectionHeader
        title="Cômodos"
        action={
          <Link
            href="/comodos"
            className="flex items-center gap-0.5 text-xs font-medium text-muted hover:text-ink"
          >
            Ver todos <ChevronRight className="size-4" aria-hidden />
          </Link>
        }
      />

      {!rooms.hasRooms ? (
        <Link
          href="/comodos"
          className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-dashed border-line px-4 py-3 hover:border-accent/60"
        >
          <span>
            <span className="block text-sm font-semibold">Monte a lista de cômodos</span>
            <span className="block text-xs text-muted">
              Cadastre o que falta comprar em cada cômodo.
            </span>
          </span>
          <Sofa className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <ProgressBar percent={progress.percent} label="Progresso geral dos cômodos" />
            <span className="text-sm font-semibold tabular-nums">{progress.percent}%</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            {progress.total === 0
              ? 'Nenhum item cadastrado ainda.'
              : `${progress.purchased} de ${progress.total} ${progress.total === 1 ? 'item comprado' : 'itens comprados'}`}
          </p>

          {pendingHigh.length > 0 && (
            <ul className="mt-3">
              {pendingHigh.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/itens/${item.id}`}
                    className="-mx-2 flex min-h-12 items-center gap-3 rounded-2xl px-2 py-2 hover:bg-surface"
                  >
                    <span
                      aria-hidden
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2"
                    >
                      <CircleCheck className="size-4 text-muted" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {item.roomName} · prioridade alta
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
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
          <AccountCard
            key={account.id}
            account={account}
            href={`/contas/${account.id}`}
            className="w-[82%] shrink-0 snap-start"
          />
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
