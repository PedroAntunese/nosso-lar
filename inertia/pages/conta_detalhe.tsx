import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Archive, ArchiveRestore, Lock, LockOpen, Pencil, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import type AccountsController from '#controllers/accounts_controller'
import { AccountCard } from '~/components/account_card'
import { AppShell, ScreenHeader, SectionHeader } from '~/components/app_shell'
import { EntryRow } from '~/components/entry_row'
import { EntrySheet, type SheetTarget } from '~/components/entry_sheet'
import { formatBRL, monthLabel } from '~/lib/format'

type Props = InferPageProps<AccountsController, 'show'>

export default function ContaDetalhe({ account, months, sheetAccounts }: Props) {
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const status = useForm({})
  const [confirmingArchive, setConfirmingArchive] = useState(false)
  const statusError = (status.errors as Record<string, string>).form

  return (
    <AppShell>
      <Head title={account.name} />
      <ScreenHeader
        title={account.name}
        backHref="/contas"
        action={
          !account.archived && (
            <Link
              href={`/contas/${account.id}/editar`}
              aria-label="Editar conta"
              className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-surface-2"
            >
              <Pencil className="size-[18px]" aria-hidden />
            </Link>
          )
        }
      />

      <AccountCard account={account} />
      <p className="mt-3 text-xs text-muted">
        Saldo inicial {formatBRL(account.openingBalanceCents)} em{' '}
        {monthLabel(account.trackingSince)}
      </p>

      {account.archived ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">Conta arquivada</p>
          <p className="mt-1 text-xs text-muted">
            Ela não recebe lançamentos nem aparece no painel. O histórico fica guardado.
          </p>
          <button
            type="button"
            disabled={status.processing}
            onClick={() => status.post(`/contas/${account.id}/desarquivar`)}
            className="mt-3 flex h-11 items-center gap-2 rounded-full border border-line bg-surface-2 px-4 text-sm font-semibold hover:border-accent/60 disabled:opacity-60"
          >
            <ArchiveRestore className="size-4" aria-hidden />
            Desarquivar
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setSheet({ type: 'deposit', accountId: account.id })}
          className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff]"
        >
          <Plus className="size-5" aria-hidden />
          Novo lançamento
        </button>
      )}

      <div className="mt-8 flex flex-col gap-7">
        {months.map((month) => (
          <section key={month.month} aria-label={monthLabel(month.month)}>
            <SectionHeader
              title={monthLabel(month.month)}
              action={
                <span
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                    month.closed ? 'bg-surface-2 text-ink' : 'border border-line text-muted'
                  }`}
                >
                  {month.closed ? (
                    <Lock className="size-3" aria-hidden />
                  ) : (
                    <LockOpen className="size-3" aria-hidden />
                  )}
                  {month.closed ? 'Fechado' : 'Aberto'}
                </span>
              }
            />

            <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-surface p-3 text-xs">
              <Total label="Aportes" value={`+ ${formatBRL(month.depositsCents)}`} positive />
              <Total label="Rendimentos" value={`+ ${formatBRL(month.yieldsCents)}`} positive />
              <Total label="Saques" value={`− ${formatBRL(month.withdrawalsCents)}`} />
            </dl>

            {month.entries.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nenhum lançamento neste mês.</p>
            ) : (
              <ul className="mt-2">
                {month.entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    onSelect={
                      month.closed || account.archived ? undefined : () => setSheet({ entry })
                    }
                  />
                ))}
              </ul>
            )}
            {month.closed && month.entries.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                Mês fechado: os lançamentos ficam travados até o mês ser reaberto.
              </p>
            )}
          </section>
        ))}
      </div>

      {!account.archived && (
        <section className="mt-10 border-t border-line pt-5">
          {statusError && (
            <p
              role="alert"
              className="mb-3 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {statusError}
            </p>
          )}
          {confirmingArchive ? (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmingArchive(false)}
                className="h-12 flex-1 rounded-full border border-line text-sm font-semibold text-muted hover:text-ink"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={status.processing}
                onClick={() => {
                  setConfirmingArchive(false)
                  status.post(`/contas/${account.id}/arquivar`)
                }}
                className="h-12 flex-1 rounded-full bg-surface-2 text-sm font-semibold hover:border-accent/60 disabled:opacity-60"
              >
                Confirmar arquivar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingArchive(true)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted hover:bg-surface hover:text-ink"
            >
              <Archive className="size-4" aria-hidden />
              Arquivar conta
            </button>
          )}
          <p className="mt-2 text-center text-xs text-muted">
            Só é possível arquivar uma conta com saldo zero.
          </p>
        </section>
      )}

      {sheet && <EntrySheet target={sheet} accounts={sheetAccounts} onClose={closeSheet} />}
    </AppShell>
  )
}

function Total({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd
        className={`mt-0.5 font-semibold tabular-nums ${positive ? 'text-positive' : 'text-ink'}`}
      >
        {value}
      </dd>
    </div>
  )
}
