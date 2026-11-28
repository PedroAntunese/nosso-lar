import { Head, Link, router, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Sofa,
  Trash2,
  X,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type RoomsController from '#controllers/rooms_controller'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { ConfirmDialog } from '~/components/confirm_dialog'
import { FormField } from '~/components/form_field'
import { ProgressBar } from '~/components/progress_bar'

type Props = InferPageProps<RoomsController, 'index'>
type RoomView = Props['rooms'][number]

export default function Comodos({ overall, rooms }: Props) {
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [renamingId, setRenamingId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<RoomView | null>(null)
  const [busy, setBusy] = useState(false)

  function move(room: RoomView, direction: 'up' | 'down') {
    router.post(`/comodos/${room.id}/mover`, { direction }, { preserveScroll: true })
  }

  function confirmDelete() {
    if (!deleting) return
    router.delete(`/comodos/${deleting.id}`, {
      preserveScroll: true,
      onStart: () => setBusy(true),
      onFinish: () => {
        setBusy(false)
        setDeleting(null)
      },
    })
  }

  return (
    <AppShell>
      <Head title="Cômodos" />
      <ScreenHeader
        title="Cômodos"
        action={
          rooms.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditing(!editing)
                setRenamingId(null)
              }}
              className="flex size-11 items-center justify-center rounded-full text-sm font-semibold text-accent hover:bg-surface-2"
              aria-label={editing ? 'Concluir edição' : 'Editar lista'}
              data-needs-online
            >
              {editing ? (
                <Check className="size-5" aria-hidden />
              ) : (
                <Pencil className="size-5" aria-hidden />
              )}
            </button>
          ) : undefined
        }
      />

      <section
        aria-label="Progresso geral"
        className="rounded-3xl border border-line bg-surface p-5"
      >
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs text-muted">Progresso geral</p>
            <p className="mt-1 text-[34px] leading-none font-bold tabular-nums">
              {overall.percent}%
            </p>
          </div>
          <p className="text-sm text-muted tabular-nums">
            {overall.purchased} de {overall.total} {overall.total === 1 ? 'item' : 'itens'}{' '}
            {overall.purchased === 1 ? 'comprado' : 'comprados'}
          </p>
        </div>
        <div className="mt-4">
          <ProgressBar percent={overall.percent} label="Progresso geral" />
        </div>
      </section>

      {rooms.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-3xl border border-line bg-surface px-6 py-10 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand">
            <Sofa className="size-7" aria-hidden />
          </span>
          <h2 className="mt-5 text-lg font-semibold">Nenhum cômodo ainda</h2>
          <p className="mt-2 max-w-64 text-sm text-muted">
            Crie o primeiro, como Cozinha ou Quarto, e liste o que falta comprar.
          </p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {rooms.map((room, index) => (
            <li key={room.id}>
              {renamingId === room.id ? (
                <RenameForm room={room} onDone={() => setRenamingId(null)} />
              ) : (
                <RoomCard
                  room={room}
                  editing={editing}
                  isFirst={index === 0}
                  isLast={index === rooms.length - 1}
                  onMove={(direction) => move(room, direction)}
                  onRename={() => setRenamingId(room.id)}
                  onDelete={() => setDeleting(room)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <NewRoomForm onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          data-needs-online
          onClick={() => setAdding(true)}
          className="mt-3 flex h-16 w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-line text-sm font-medium text-muted hover:border-accent/60 hover:text-ink"
        >
          <Plus className="size-4" aria-hidden />
          Novo cômodo
        </button>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Excluir ${deleting.name}?`}
          confirmLabel="Excluir"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        >
          {deleting.total === 0 ? (
            <p>Este cômodo não tem itens. Não dá para desfazer.</p>
          ) : (
            <p>
              Serão apagados{' '}
              <strong className="text-ink">
                {deleting.total} {deleting.total === 1 ? 'item' : 'itens'}
              </strong>
              , com os orçamentos e as fotos. Não dá para desfazer.
            </p>
          )}
        </ConfirmDialog>
      )}
    </AppShell>
  )
}

function RoomCard({
  room,
  editing,
  isFirst,
  isLast,
  onMove,
  onRename,
  onDelete,
}: {
  room: RoomView
  editing: boolean
  isFirst: boolean
  isLast: boolean
  onMove: (direction: 'up' | 'down') => void
  onRename: () => void
  onDelete: () => void
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-[15px] font-semibold">{room.name}</h2>
        <span className="text-sm font-semibold tabular-nums">{room.percent}%</span>
      </div>
      <div className="mt-3">
        <ProgressBar percent={room.percent} label={`Progresso de ${room.name}`} />
      </div>
      <p className="mt-2 text-xs text-muted tabular-nums">
        {room.total === 0
          ? 'Nenhum item'
          : `${room.purchased} de ${room.total} ${room.total === 1 ? 'item comprado' : 'itens comprados'}`}
      </p>
    </>
  )

  if (!editing) {
    return (
      <Link
        href={`/comodos/${room.id}`}
        className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-accent/60"
      >
        <div className="min-w-0 flex-1">{body}</div>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
    )
  }

  return (
    <div className="rounded-3xl border border-line bg-surface p-5">
      <div>{body}</div>
      <div className="mt-4 flex items-center gap-2">
        <IconButton label={`Subir ${room.name}`} disabled={isFirst} onClick={() => onMove('up')}>
          <ArrowUp className="size-4" aria-hidden />
        </IconButton>
        <IconButton label={`Descer ${room.name}`} disabled={isLast} onClick={() => onMove('down')}>
          <ArrowDown className="size-4" aria-hidden />
        </IconButton>
        <span className="flex-1" />
        <IconButton label={`Renomear ${room.name}`} onClick={onRename}>
          <Pencil className="size-4" aria-hidden />
        </IconButton>
        <IconButton label={`Excluir ${room.name}`} onClick={onDelete} danger>
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex size-11 items-center justify-center rounded-full border border-line bg-surface-2 hover:border-accent/60 disabled:opacity-30 ${
        danger ? 'text-danger' : ''
      }`}
    >
      {children}
    </button>
  )
}

function NewRoomForm({ onDone }: { onDone: () => void }) {
  const { data, setData, post, processing, errors, reset } = useForm({ name: '' })

  function submit(event: FormEvent) {
    event.preventDefault()
    post('/comodos', {
      onSuccess: () => {
        reset()
        onDone()
      },
    })
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mt-3 flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5"
    >
      <FormField
        label="Nome do cômodo"
        name="name"
        placeholder="Ex.: Cozinha"
        autoFocus
        maxLength={60}
        value={data.name}
        onChange={(value) => setData('name', value)}
        error={errors.name}
      />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onDone}
          className="h-12 rounded-full border border-line bg-surface-2 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={processing}
          className="h-12 rounded-full bg-brand text-sm font-semibold disabled:opacity-60"
        >
          Criar
        </button>
      </div>
    </form>
  )
}

function RenameForm({ room, onDone }: { room: RoomView; onDone: () => void }) {
  const { data, setData, patch, processing, errors } = useForm({ name: room.name })

  function submit(event: FormEvent) {
    event.preventDefault()
    patch(`/comodos/${room.id}`, { preserveScroll: true, onSuccess: onDone })
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-4 rounded-3xl border border-accent/60 bg-surface p-5"
    >
      <FormField
        label="Novo nome"
        name="name"
        autoFocus
        maxLength={60}
        value={data.name}
        onChange={(value) => setData('name', value)}
        error={errors.name}
      />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onDone}
          className="flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface-2 text-sm font-semibold"
        >
          <X className="size-4" aria-hidden />
          Cancelar
        </button>
        <button
          type="submit"
          disabled={processing}
          className="h-12 rounded-full bg-brand text-sm font-semibold disabled:opacity-60"
        >
          Salvar
        </button>
      </div>
    </form>
  )
}
