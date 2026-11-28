import { Head } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { ArrowDownLeft, ChevronDown, Download, Ellipsis, Search, Sprout } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type EvolutionController from '#controllers/evolution_controller'
import { AppShell, ScreenHeader, SectionHeader } from '~/components/app_shell'
import { AreaChart, type ChartPoint } from '~/components/area_chart'
import { EntryRow } from '~/components/entry_row'
import { formatBRL, monthLabel, monthShort } from '~/lib/format'

type Props = InferPageProps<EvolutionController, 'index'>

const RANGES = [
  { key: '6m', label: '6 meses', months: 6 },
  { key: '1a', label: '1 ano', months: 12 },
  { key: 'tudo', label: 'Tudo', months: Number.POSITIVE_INFINITY },
] as const

type RangeKey = (typeof RANGES)[number]['key']
type TypeFilter = 'all' | 'deposit' | 'yield' | 'withdrawal'

/** Menu "…" da tela: por enquanto só baixa a planilha com os dados do casal (D20). */
function MoreMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') setOpen(false)
      } else if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Mais opções"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="flex size-11 items-center justify-center rounded-full hover:bg-surface-2"
      >
        <Ellipsis className="size-5" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-12 right-0 z-30 w-56 rounded-2xl border border-line bg-surface p-2 shadow-xl"
        >
          {/* Link comum (não Inertia): é um download de arquivo, não uma tela. */}
          <a
            href="/exportar"
            role="menuitem"
            download
            onClick={() => setOpen(false)}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface-2"
          >
            <Download className="size-4" aria-hidden />
            Exportar planilha
          </a>
        </div>
      )}
    </div>
  )
}

export default function Evolucao({ history, entries }: Props) {
  const [range, setRange] = useState<RangeKey>('1a')
  const months = useMemo(() => {
    const size = RANGES.find((r) => r.key === range)!.months
    return history.slice(Math.max(history.length - size, 0))
  }, [history, range])

  const [selected, setSelected] = useState(months.length - 1)
  const selectedIndex = Math.min(selected, months.length - 1)

  const points: ChartPoint[] = months.map((m) => ({
    key: m.month,
    label: monthShort(m.month),
    longLabel: monthLabel(m.month),
    value: m.totalCents,
  }))

  const deposits = months.reduce((sum, m) => sum + m.depositsCents, 0)
  const yields = months.reduce((sum, m) => sum + m.yieldsCents, 0)

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const firstMonth = months[0]?.month ?? ''
  const visibleEntries = entries.filter((entry) => {
    if (entry.occurredOn.slice(0, 7) < firstMonth) return false
    if (typeFilter !== 'all' && entry.type !== typeFilter) return false
    const text = `${entry.title} ${entry.accountName}`.toLowerCase()
    return text.includes(query.trim().toLowerCase())
  })

  return (
    <AppShell>
      <Head title="Evolução" />
      <ScreenHeader title="Evolução" backHref="/" action={<MoreMenu />} />

      <div
        role="tablist"
        aria-label="Período"
        className="grid grid-cols-3 rounded-2xl bg-surface p-1"
      >
        {RANGES.map((option) => {
          const active = option.key === range
          return (
            <button
              key={option.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setRange(option.key)
                setSelected(Number.POSITIVE_INFINITY)
              }}
              className={`min-h-10 rounded-xl text-sm font-medium transition-colors ${
                active ? 'bg-canvas text-ink shadow' : 'text-muted hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <ArrowDownLeft className="size-3.5 text-positive" aria-hidden />
          <span className="font-semibold text-ink tabular-nums">{formatBRL(deposits)}</span> em
          aportes
        </span>
        <span className="flex items-center gap-1.5">
          <Sprout className="size-3.5 text-accent-soft" aria-hidden />
          <span className="font-semibold text-ink tabular-nums">{formatBRL(yields)}</span> de
          rendimento
        </span>
      </div>

      <div className="-mx-1 mt-4">
        <AreaChart
          title="Total guardado no fim de cada mês"
          points={points}
          selectedIndex={selectedIndex}
          onSelect={setSelected}
          formatValue={formatBRL}
        />
      </div>

      <label className="mt-6 flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 focus-within:border-accent">
        <span className="sr-only">Buscar lançamentos</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar lançamentos"
          className="flex-1 bg-transparent text-sm placeholder:text-muted focus:outline-none"
        />
        <Search className="size-4 text-muted" aria-hidden />
      </label>

      <section className="mt-6">
        <SectionHeader
          title="Lançamentos"
          action={
            <label className="relative flex items-center">
              <span className="sr-only">Filtrar por tipo</span>
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
                className="appearance-none rounded-full bg-transparent py-1 pr-6 pl-2 text-xs font-medium text-muted hover:text-ink focus:text-ink"
              >
                <option value="all">Todos</option>
                <option value="deposit">Aportes</option>
                <option value="yield">Rendimentos</option>
                <option value="withdrawal">Saques</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1 size-4 text-muted"
                aria-hidden
              />
            </label>
          }
        />
        {visibleEntries.length > 0 ? (
          <ul>
            {visibleEntries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">Nenhum lançamento encontrado.</p>
        )}
      </section>
    </AppShell>
  )
}
