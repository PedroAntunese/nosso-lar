import { Head, router, useForm, usePage } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import {
  Camera,
  CircleCheck,
  ExternalLink,
  Hammer,
  Package,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type RoomItemsController from '#controllers/room_items_controller'
import { AppShell, ScreenHeader, SectionHeader } from '~/components/app_shell'
import { ConfirmDialog } from '~/components/confirm_dialog'
import { FormField } from '~/components/form_field'
import { Segmented } from '~/components/segmented'
import { dayMonth, formatBRL } from '~/lib/format'
import {
  KIND_LABEL,
  PRIORITIES,
  PRIORITY_LABEL,
  centsToInput,
  type ItemKind,
  type ItemPriority,
} from '~/lib/rooms'

type Props = InferPageProps<RoomItemsController, 'show'>
type QuoteView = Props['quotes'][number]

export default function Item({ room, item, photos, maxPhotos, quotes }: Props) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const KindIcon = item.kind === 'service' ? Hammer : Package

  function purchase(quoteId: number | null) {
    router.post(`/itens/${item.id}/comprar`, { quoteId }, { preserveScroll: true })
  }

  function confirmDelete() {
    router.delete(`/itens/${item.id}`, {
      onStart: () => setBusy(true),
      onFinish: () => setBusy(false),
    })
  }

  return (
    <AppShell>
      <Head title={item.name} />
      <ScreenHeader title={room.name} backHref={`/comodos/${room.id}`} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight font-bold break-words">{item.name}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <KindIcon className="size-3.5" aria-hidden />
              {KIND_LABEL[item.kind]}
            </span>
            <span>Prioridade {PRIORITY_LABEL[item.priority].toLowerCase()}</span>
          </p>
        </div>
        <button
          type="button"
          data-needs-online
          onClick={() => setEditing(!editing)}
          aria-label={editing ? 'Fechar edição' : 'Editar item'}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 hover:border-accent/60"
        >
          {editing ? (
            <X className="size-4" aria-hidden />
          ) : (
            <Pencil className="size-4" aria-hidden />
          )}
        </button>
      </div>

      {editing ? (
        <EditItemForm
          item={item}
          onDone={() => setEditing(false)}
          onDelete={() => setDeleting(true)}
        />
      ) : (
        <section className="mt-5 rounded-3xl border border-line bg-surface p-5">
          {item.purchased ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-positive">
                  <CircleCheck className="size-4" aria-hidden />
                  Comprado
                  {item.purchasedOn && (
                    <span className="font-normal text-muted">em {dayMonth(item.purchasedOn)}</span>
                  )}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {item.paidCents !== null ? formatBRL(item.paidCents) : 'Valor não informado'}
                </p>
              </div>
              <button
                type="button"
                data-needs-online
                onClick={() =>
                  router.post(`/itens/${item.id}/desfazer-compra`, {}, { preserveScroll: true })
                }
                className="flex h-11 items-center gap-2 rounded-full border border-line bg-surface-2 px-4 text-sm font-semibold hover:border-accent/60"
              >
                <Undo2 className="size-4" aria-hidden />
                Desfazer
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
              <div>
                <p className="text-xs text-muted">Valor do item</p>
                <p className="mt-1 text-2xl font-bold whitespace-nowrap tabular-nums">
                  {item.amountCents !== null ? formatBRL(item.amountCents) : '—'}
                </p>
              </div>
              <button
                type="button"
                data-needs-online
                onClick={() => purchase(null)}
                className="h-11 rounded-full bg-brand px-5 text-sm font-semibold"
              >
                Marcar como comprado
              </button>
            </div>
          )}
          {item.productUrl && (
            <a
              href={item.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center gap-2 text-sm font-medium text-accent hover:underline"
            >
              <ExternalLink className="size-4 shrink-0" aria-hidden />
              <span className="truncate">Ver o produto na loja</span>
            </a>
          )}
        </section>
      )}

      <Photos itemId={item.id} photos={photos} maxPhotos={maxPhotos} />
      <Quotes itemId={item.id} quotes={quotes} purchased={item.purchased} onPurchase={purchase} />

      {deleting && (
        <ConfirmDialog
          title={`Excluir ${item.name}?`}
          confirmLabel="Excluir"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(false)}
        >
          <p>
            O item será apagado com os {quotes.length}{' '}
            {quotes.length === 1 ? 'orçamento' : 'orçamentos'} e as {photos.length}{' '}
            {photos.length === 1 ? 'foto' : 'fotos'}. Não dá para desfazer.
          </p>
        </ConfirmDialog>
      )}
    </AppShell>
  )
}

function EditItemForm({
  item,
  onDone,
  onDelete,
}: {
  item: Props['item']
  onDone: () => void
  onDelete: () => void
}) {
  const { data, setData, patch, processing, errors } = useForm<{
    name: string
    kind: ItemKind
    priority: ItemPriority
    productUrl: string
    amount: string
  }>({
    name: item.name,
    kind: item.kind,
    priority: item.priority,
    productUrl: item.productUrl ?? '',
    amount: centsToInput(item.amountCents),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    patch(`/itens/${item.id}`, { preserveScroll: true, onSuccess: onDone })
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mt-5 flex flex-col gap-4 rounded-3xl border border-accent/60 bg-surface p-5"
    >
      <FormField
        label="Nome"
        name="name"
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
      <FormField
        label="Link do produto (opcional)"
        name="productUrl"
        type="url"
        inputMode="url"
        placeholder="https://"
        value={data.productUrl}
        onChange={(value) => setData('productUrl', value)}
        error={errors.productUrl}
      />
      <FormField
        label="Valor (opcional)"
        name="amount"
        inputMode="decimal"
        placeholder="0,00"
        value={data.amount}
        onChange={(value) => setData('amount', value)}
        error={errors.amount}
      />
      <button
        type="submit"
        disabled={processing}
        className="h-12 rounded-full bg-brand text-sm font-semibold disabled:opacity-60"
      >
        Salvar
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="flex h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold text-danger hover:border-danger/60"
      >
        <Trash2 className="size-4" aria-hidden />
        Excluir item
      </button>
    </form>
  )
}

function Photos({
  itemId,
  photos,
  maxPhotos,
}: {
  itemId: number
  photos: Props['photos']
  maxPhotos: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const { props } = usePage<{ errors?: Record<string, string> }>()
  const error = props.errors?.photo
  const canAdd = photos.length < maxPhotos

  function upload(file: File | undefined) {
    if (!file) return
    router.post(
      `/itens/${itemId}/fotos`,
      { photo: file },
      {
        forceFormData: true,
        preserveScroll: true,
        onStart: () => setUploading(true),
        onFinish: () => {
          setUploading(false)
          if (inputRef.current) inputRef.current.value = ''
        },
      }
    )
  }

  return (
    <section className="mt-8" aria-label="Fotos">
      <SectionHeader
        title="Fotos"
        action={
          <span className="text-xs text-muted tabular-nums">
            {photos.length} de {maxPhotos}
          </span>
        }
      />
      <ul className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className="relative aspect-square overflow-hidden rounded-2xl bg-surface-2"
          >
            <img
              src={`/fotos/${photo.id}`}
              alt={`Foto ${index + 1} do item`}
              className="size-full object-cover"
              loading="lazy"
            />
            <button
              type="button"
              aria-label={`Remover foto ${index + 1}`}
              data-needs-online
              onClick={() => router.delete(`/fotos/${photo.id}`, { preserveScroll: true })}
              className="absolute top-1 right-1 flex size-9 items-center justify-center rounded-full bg-canvas/80 backdrop-blur hover:bg-canvas"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
        {canAdd && (
          <li>
            <button
              type="button"
              data-needs-online
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-xs text-muted hover:border-accent/60 hover:text-ink disabled:opacity-60"
            >
              <Camera className="size-5" aria-hidden />
              {uploading ? 'Enviando…' : 'Adicionar'}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Escolher foto"
        onChange={(event) => upload(event.target.files?.[0])}
      />
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">JPG, PNG ou WebP, até 5 MB cada.</p>
    </section>
  )
}

function Quotes({
  itemId,
  quotes,
  purchased,
  onPurchase,
}: {
  itemId: number
  quotes: QuoteView[]
  purchased: boolean
  onPurchase: (quoteId: number) => void
}) {
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<QuoteView | null>(null)

  return (
    <section className="mt-8" aria-label="Orçamentos">
      <SectionHeader
        title="Orçamentos"
        action={
          !adding && (
            <button
              type="button"
              data-needs-online
              onClick={() => setAdding(true)}
              className="flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-accent"
            >
              <Plus className="size-4" aria-hidden />
              Adicionar
            </button>
          )
        }
      />

      {quotes.length === 0 && !adding && (
        <p className="rounded-2xl border border-line bg-surface px-4 py-6 text-center text-sm text-muted">
          Nenhum orçamento. Adicione os de cada fornecedor para comparar lado a lado.
        </p>
      )}

      {quotes.length > 0 && (
        <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 scrollbar-none">
          {quotes.map((quote) => (
            <li key={quote.id} className="w-[72%] max-w-[260px] shrink-0 snap-start">
              {editingId === quote.id ? (
                <QuoteForm
                  action={{ method: 'patch', url: `/orcamentos/${quote.id}` }}
                  initial={quote}
                  onDone={() => setEditingId(null)}
                />
              ) : (
                <QuoteCard
                  quote={quote}
                  purchased={purchased}
                  onBuy={() => onPurchase(quote.id)}
                  onEdit={() => setEditingId(quote.id)}
                  onDelete={() => setDeleting(quote)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <div className="mt-3">
          <QuoteForm
            action={{ method: 'post', url: `/itens/${itemId}/orcamentos` }}
            onDone={() => setAdding(false)}
          />
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title="Excluir orçamento?"
          confirmLabel="Excluir"
          onConfirm={() => {
            router.delete(`/orcamentos/${deleting.id}`, { preserveScroll: true })
            setDeleting(null)
          }}
          onCancel={() => setDeleting(null)}
        >
          <p>
            O orçamento de <strong className="text-ink">{deleting.supplier}</strong> (
            {formatBRL(deleting.amountCents)}) será apagado.
            {deleting.isChosen && ' Ele foi o escolhido na compra; o item continua comprado.'}
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}

function QuoteCard({
  quote,
  purchased,
  onBuy,
  onEdit,
  onDelete,
}: {
  quote: QuoteView
  purchased: boolean
  onBuy: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <article
      className={`flex h-full flex-col rounded-3xl border p-4 ${
        quote.isLowest ? 'border-positive/60 bg-positive/5' : 'border-line bg-surface'
      }`}
    >
      <div className="flex min-h-6 flex-wrap items-center gap-1.5">
        {quote.isLowest && (
          <span className="rounded-full bg-positive/15 px-2 py-0.5 text-[11px] font-semibold text-positive">
            Menor valor
          </span>
        )}
        {quote.isChosen && (
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
            Escolhido
          </span>
        )}
      </div>
      <h3 className="mt-1 truncate text-sm font-semibold">{quote.supplier}</h3>
      <p className="mt-1 text-2xl font-bold tabular-nums">{formatBRL(quote.amountCents)}</p>
      {quote.note && <p className="mt-2 text-xs break-words text-muted">{quote.note}</p>}
      {quote.url && (
        <a
          href={quote.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
        >
          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
          Abrir link
        </a>
      )}
      <div className="mt-auto flex items-center gap-2 pt-4">
        {!purchased && (
          <button
            type="button"
            data-needs-online
            onClick={onBuy}
            className="h-11 flex-1 rounded-full bg-brand text-[13px] font-semibold"
          >
            Comprar por este
          </button>
        )}
        <button
          type="button"
          aria-label={`Editar orçamento de ${quote.supplier}`}
          data-needs-online
          onClick={onEdit}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 hover:border-accent/60"
        >
          <Pencil className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={`Excluir orçamento de ${quote.supplier}`}
          data-needs-online
          onClick={onDelete}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-danger hover:border-danger/60"
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
    </article>
  )
}

function QuoteForm({
  action,
  initial,
  onDone,
}: {
  action: { method: 'post' | 'patch'; url: string }
  initial?: QuoteView
  onDone: () => void
}) {
  const form = useForm({
    supplier: initial?.supplier ?? '',
    amount: centsToInput(initial?.amountCents ?? null),
    url: initial?.url ?? '',
    note: initial?.note ?? '',
  })
  const { data, setData, processing, errors } = form

  function submit(event: FormEvent) {
    event.preventDefault()
    form[action.method](action.url, { preserveScroll: true, onSuccess: onDone })
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-3 rounded-3xl border border-accent/60 bg-surface p-4"
    >
      <FormField
        label="Fornecedor"
        name="supplier"
        placeholder="Ex.: Loja do João"
        autoFocus
        maxLength={80}
        value={data.supplier}
        onChange={(value) => setData('supplier', value)}
        error={errors.supplier}
      />
      <FormField
        label="Valor"
        name="amount"
        inputMode="decimal"
        placeholder="0,00"
        value={data.amount}
        onChange={(value) => setData('amount', value)}
        error={errors.amount}
      />
      <FormField
        label="Link (opcional)"
        name="url"
        type="url"
        inputMode="url"
        placeholder="https://"
        value={data.url}
        onChange={(value) => setData('url', value)}
        error={errors.url}
      />
      <FormField
        label="Observação (opcional)"
        name="note"
        maxLength={200}
        value={data.note}
        onChange={(value) => setData('note', value)}
        error={errors.note}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onDone}
          className="h-11 rounded-full border border-line bg-surface-2 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={processing}
          className="h-11 rounded-full bg-brand text-sm font-semibold disabled:opacity-60"
        >
          Salvar
        </button>
      </div>
    </form>
  )
}
