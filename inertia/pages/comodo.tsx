import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { CircleCheck, ChevronRight, Hammer, ImageIcon, Package, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type RoomsController from '#controllers/rooms_controller'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { FormField } from '~/components/form_field'
import { ProgressBar } from '~/components/progress_bar'
import { Segmented } from '~/components/segmented'
import { formatBRL } from '~/lib/format'
import {
  KIND_LABEL,
  PRIORITIES,
  PRIORITY_LABEL,
  type ItemKind,
  type ItemPriority,
} from '~/lib/rooms'

type Props = InferPageProps<RoomsController, 'show'>
type ItemView = Props['items'][number]
type Filter = 'all' | 'pending' | 'purchased'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'purchased', label: 'Comprados' },
]

export default function Comodo({ room, progress, items }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)

  const visible = items.filter(
    (item) => filter === 'all' || (filter === 'purchased' ? item.purchased : !item.purchased)
  )

  return (
    <AppShell>
      <Head title={room.name} />
      <ScreenHeader title={room.name} backHref="/comodos" />

      <section
        aria-label="Progresso do cômodo"
        className="rounded-3xl border border-line bg-surface p-5"
      >
        <div className="flex items-end justify-between">
          <p className="text-[34px] leading-none font-bold tabular-nums">{progress.percent}%</p>
          <p className="text-sm text-muted tabular-nums">
            {progress.purchased} de {progress.total} {progress.total === 1 ? 'item' : 'itens'}{' '}
            {progress.purchased === 1 ? 'comprado' : 'comprados'}
          </p>
        </div>
        <div className="mt-4">
          <ProgressBar percent={progress.percent} label={`Progresso de ${room.name}`} />
        </div>
      </section>

      <div className="mt-6">
        <Segmented label="Filtrar itens" value={filter} options={FILTERS} onChange={setFilter} />
      </div>

      {items.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted">
          Nenhum item ainda. Adicione o que vocês precisam comprar ou contratar.
        </p>
      ) : visible.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted">
          {filter === 'purchased'
            ? 'Nada comprado ainda neste cômodo.'
            : 'Nada pendente. Tudo comprado!'}
        </p>
      ) : (
        PRIORITIES.map((priority) => {
          const group = visible.filter((item) => item.priority === priority)
          if (group.length === 0) return null
          return (
            <section
              key={priority}
              className="mt-7"
              aria-label={`Prioridade ${PRIORITY_LABEL[priority].toLowerCase()}`}
            >
              <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold">
                Prioridade {PRIORITY_LABEL[priority].toLowerCase()}
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted tabular-nums">
                  {group.length}
                </span>
              </h2>
              <ul className="flex flex-col gap-2">
                {group.map((item) => (
                  <li key={item.id}>
                    <ItemRow item={item} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}

      {adding ? (
        <NewItemForm roomId={room.id} onCancel={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          data-needs-online
          onClick={() => setAdding(true)}
          className="mt-6 flex h-16 w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-line text-sm font-medium text-muted hover:border-accent/60 hover:text-ink"
        >
          <Plus className="size-4" aria-hidden />
          Novo item ou serviço
        </button>
      )}
    </AppShell>
  )
}

function ItemRow({ item }: { item: ItemView }) {
  const KindIcon = item.kind === 'service' ? Hammer : Package
  // Comprado: o que foi pago. Pendente: o menor orçamento, ou o valor do item.
  const value = item.purchased ? item.paidCents : (item.lowestQuoteCents ?? item.amountCents)
  const valueHint = item.purchased
    ? 'pago'
    : item.lowestQuoteCents !== null && item.quotesCount > 1
      ? 'menor orçamento'
      : item.lowestQuoteCents !== null
        ? 'orçamento'
        : null

  return (
    <Link
      href={`/itens/${item.id}`}
      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-accent/60"
    >
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-2 text-muted">
        {item.photoId ? (
          <img
            src={`/fotos/${item.photoId}`}
            alt=""
            className="size-full object-cover"
            loading="lazy"
          />
        ) : (
          <ImageIcon className="size-5" aria-hidden />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-sm font-semibold ${item.purchased ? 'text-muted line-through' : ''}`}
        >
          {item.name}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs whitespace-nowrap text-muted">
          <KindIcon className="size-3.5" aria-hidden />
          {KIND_LABEL[item.kind]}
          {item.quotesCount > 0 && (
            <span>
              · {item.quotesCount} {item.quotesCount === 1 ? 'orçamento' : 'orçamentos'}
            </span>
          )}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {item.purchased && (
          <span className="flex items-center gap-1 text-xs font-semibold text-positive">
            <CircleCheck className="size-4" aria-hidden />
            Comprado
          </span>
        )}
        {value !== null && (
          <span className="text-sm font-semibold tabular-nums">{formatBRL(value)}</span>
        )}
        {valueHint && !item.purchased && (
          <span className="text-[11px] text-muted">{valueHint}</span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  )
}

function NewItemForm({ roomId, onCancel }: { roomId: number; onCancel: () => void }) {
  const { data, setData, post, processing, errors } = useForm<{
    name: string
    kind: ItemKind
    priority: ItemPriority
  }>({ name: '', kind: 'product', priority: 'medium' })

  function submit(event: FormEvent) {
    event.preventDefault()
    post(`/comodos/${roomId}/itens`)
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mt-6 flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5"
    >
      <h2 className="text-[15px] font-semibold">Novo item ou serviço</h2>
      <FormField
        label="Nome"
        name="name"
        placeholder="Ex.: Geladeira"
        autoFocus
        maxLength={100}
        value={data.name}
        onChange={(value) => setData('name', value)}
        error={errors.name}
      />
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Tipo</p>
        <Segmented
          label="Tipo"
          value={data.kind}
          options={[
            { value: 'product', label: 'Produto' },
            { value: 'service', label: 'Serviço' },
          ]}
          onChange={(value) => setData('kind', value)}
        />
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Prioridade</p>
        <Segmented
          label="Prioridade"
          value={data.priority}
          options={PRIORITIES.map((value) => ({ value, label: PRIORITY_LABEL[value] }))}
          onChange={(value) => setData('priority', value)}
        />
      </div>
      <p className="text-xs text-muted">Link, valor, fotos e orçamentos entram na próxima tela.</p>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 rounded-full border border-line bg-surface-2 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={processing}
          className="h-12 rounded-full bg-brand text-sm font-semibold disabled:opacity-60"
        >
          Adicionar
        </button>
      </div>
    </form>
  )
}
