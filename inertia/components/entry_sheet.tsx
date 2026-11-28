import { useForm } from '@inertiajs/react'
import { ArrowDownLeft, ArrowUpRight, Sprout, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { EntryRowData } from '../../app/utils/view_types'
import { FormField } from '~/components/form_field'
import { formatBRL } from '~/lib/format'

type EntryType = EntryRowData['type']

const TYPES: { value: EntryType; label: string; icon: LucideIcon }[] = [
  { value: 'deposit', label: 'Aporte', icon: ArrowDownLeft },
  { value: 'yield', label: 'Rendimento', icon: Sprout },
  { value: 'withdrawal', label: 'Saque', icon: ArrowUpRight },
]

export interface SheetAccount {
  id: number
  name: string
}

/** O que a folha mostra: um lançamento novo (tipo já escolhido) ou um existente. */
export type SheetTarget =
  | { entry?: undefined; type: EntryType; accountId?: number }
  | { entry: EntryRowData; type?: undefined; accountId?: undefined }

/** `YYYY-MM-DD` de hoje, no relógio do aparelho. */
function todayISO(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** `123456` -> `1.234,56`, sem o símbolo da moeda, para preencher o campo. */
function centsToField(cents: number): string {
  return formatBRL(cents).replace('R$ ', '')
}

/**
 * Folha de lançamento que sobe de baixo. Monte só enquanto estiver aberta
 * (`{target && <EntrySheet .../>}`): cada abertura começa com o formulário limpo.
 */
export function EntrySheet({
  target,
  accounts,
  onClose,
}: {
  target: SheetTarget
  accounts: SheetAccount[]
  onClose: () => void
}) {
  const entry = target.entry
  const form = useForm({
    accountId: String(entry?.accountId ?? target.accountId ?? accounts[0]?.id ?? ''),
    type: (entry?.type ?? target.type) as EntryType,
    amount: entry ? centsToField(entry.amountCents) : '',
    occurredOn: entry?.occurredOn ?? todayISO(),
    note: entry?.note ?? '',
  })
  const { data, setData, processing, errors } = form
  // `form` não é um campo: guarda os bloqueios gerais (ex.: conta arquivada).
  const formError = (errors as Record<string, string | undefined>).form
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>('input:not([disabled])')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus?.()
    }
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault()
    form.transform((values) => ({ ...values, accountId: Number(values.accountId) }))
    const options = { preserveScroll: true, onSuccess: onClose }
    if (entry) form.put(`/lancamentos/${entry.id}`, options)
    else form.post('/lancamentos', options)
  }

  function remove() {
    if (!entry) return
    form.delete(`/lancamentos/${entry.id}`, { preserveScroll: true, onSuccess: onClose })
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        aria-label="Fechar"
        tabIndex={-1}
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 cursor-default bg-black/60"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-sheet-title"
        className="sheet-panel relative max-h-dvh w-full max-w-[430px] overflow-y-auto rounded-t-[28px] border-t border-line bg-surface px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <header className="mb-5 flex items-center justify-between">
          <h2 id="entry-sheet-title" className="text-[17px] font-semibold">
            {entry ? 'Editar lançamento' : 'Novo lançamento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>

        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <p
              role="alert"
              className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {formError}
            </p>
          )}

          <div
            role="radiogroup"
            aria-label="Tipo"
            className="grid grid-cols-3 rounded-full bg-canvas p-1"
          >
            {TYPES.map(({ value, label, icon: Icon }) => {
              const active = data.type === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setData('type', value)}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-colors ${
                    active ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              )
            })}
          </div>

          <div>
            <label htmlFor="entry-account" className="mb-1.5 block text-xs font-medium text-muted">
              Conta
            </label>
            <select
              id="entry-account"
              value={data.accountId}
              disabled={Boolean(entry)}
              onChange={(event) => setData('accountId', event.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-canvas px-4 text-sm text-ink focus:border-accent disabled:opacity-60"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
            {errors.accountId && (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {errors.accountId}
              </p>
            )}
          </div>

          <FormField
            label="Valor (R$)"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={data.amount}
            onChange={(value) => setData('amount', value)}
            error={errors.amount}
          />
          <FormField
            label="Data"
            name="occurredOn"
            type="date"
            value={data.occurredOn}
            onChange={(value) => setData('occurredOn', value)}
            error={errors.occurredOn}
          />
          <FormField
            label="Observação (opcional)"
            name="note"
            maxLength={120}
            autoComplete="off"
            value={data.note}
            onChange={(value) => setData('note', value)}
            error={errors.note}
          />

          <button
            type="submit"
            disabled={processing}
            className="mt-1 h-14 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {processing ? 'Salvando…' : entry ? 'Salvar alterações' : 'Salvar lançamento'}
          </button>

          {entry &&
            (confirmingDelete ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="h-12 flex-1 rounded-full border border-line text-sm font-semibold text-muted hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={remove}
                  disabled={processing}
                  className="h-12 flex-1 rounded-full border border-danger/60 text-sm font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
                >
                  Confirmar exclusão
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="h-12 rounded-full text-sm font-semibold text-danger hover:bg-danger/10"
              >
                Excluir lançamento
              </button>
            ))}
        </form>
      </div>
    </div>
  )
}
