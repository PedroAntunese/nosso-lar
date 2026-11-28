import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Archive, ArchiveRestore, CalendarCheck, Lock, LockOpen, Pencil, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import type AccountsController from '#controllers/accounts_controller'
import { AccountCard } from '~/components/account_card'
import { AppShell, ScreenHeader, SectionHeader } from '~/components/app_shell'
import { ConfirmDialog } from '~/components/confirm_dialog'
import { EntryRow } from '~/components/entry_row'
import { EntrySheet, type SheetTarget } from '~/components/entry_sheet'
import { ENTRY_TONE } from '~/lib/entry_tone'
import { dateLabel, formatBRL, monthLabel } from '~/lib/format'

type Props = InferPageProps<AccountsController, 'show'>

export default function ContaDetalhe({
  account,
  months,
  pendingMonth,
  reopenPlans,
  closures,
  sheetAccounts,
}: Props) {
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const status = useForm({})
  const [confirmingArchive, setConfirmingArchive] = useState(false)
  const [reopening, setReopening] = useState<string | null>(null)
  const cancelReopen = useCallback(() => setReopening(null), [])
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
              data-needs-online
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

      {statusError && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {statusError}
        </p>
      )}

      {pendingMonth && !account.archived && (
        <Link
          href={`/contas/${account.id}/fechar/${pendingMonth}`}
          data-needs-online
          className="mt-4 flex min-h-14 items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-3 hover:border-accent"
        >
          <CalendarCheck className="size-5 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {monthLabel(pendingMonth)} pronto para fechar
            </span>
            <span className="block text-xs text-muted">Confira o saldo com o banco.</span>
          </span>
          <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold">
            Fechar mês
          </span>
        </Link>
      )}

      {account.archived ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">Conta arquivada</p>
          <p className="mt-1 text-xs text-muted">
            Ela não recebe lançamentos nem aparece no painel. O histórico fica guardado.
          </p>
          <button
            type="button"
            data-needs-online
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
          data-needs-online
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
              <Total label="Aportes" value={`+ ${formatBRL(month.depositsCents)}`} tone="deposit" />
              <Total label="Rendimentos" value={`+ ${formatBRL(month.yieldsCents)}`} tone="yield" />
              <Total
                label="Saques"
                value={`− ${formatBRL(month.withdrawalsCents)}`}
                tone="withdrawal"
              />
            </dl>

            <ClosureNote
              closure={closures.find((closure) => closure.month === month.month)}
              onReopen={
                month.closed && !account.archived ? () => setReopening(month.month) : undefined
              }
            />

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
              data-needs-online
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

      {reopening && (
        <ConfirmDialog
          title={`Reabrir ${monthLabel(reopening)}?`}
          confirmLabel="Reabrir"
          busy={status.processing}
          onCancel={cancelReopen}
          onConfirm={() => {
            const month = reopening
            setReopening(null)
            status.post(`/contas/${account.id}/reabrir/${month}`, { preserveScroll: true })
          }}
        >
          <ReopenWarning months={reopenPlans[reopening] ?? [reopening]} />
        </ConfirmDialog>
      )}
    </AppShell>
  )
}

function Total({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: keyof typeof ENTRY_TONE
}) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold tabular-nums ${ENTRY_TONE[tone].text}`}>{value}</dd>
    </div>
  )
}

/** Texto da confirmação: lista os meses que a reabertura leva junto (P01). */
function ReopenWarning({ months }: { months: string[] }) {
  const [first, ...later] = months
  return (
    <>
      <p>
        {monthLabel(first)} volta a aceitar lançamentos e precisa ser fechado de novo, com nova
        conferência.
      </p>
      {later.length > 0 && (
        <>
          <p className="mt-3 font-medium text-ink">
            Os meses seguintes dependem do saldo de {monthLabel(first)} e serão reabertos juntos:
          </p>
          <ul className="mt-1 list-disc pl-5">
            {later.map((month) => (
              <li key={month}>{monthLabel(month)}</li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

type ClosureInfo = Props['closures'][number]

/** Quem fechou ou reabriu o mês, e quando; mês fechado ganha o botão de reabrir. */
function ClosureNote({
  closure,
  onReopen,
}: {
  closure: ClosureInfo | undefined
  onReopen?: () => void
}) {
  if (!closure) return null
  return (
    <div className="mt-2 flex items-center justify-between gap-3">
      <p className="min-w-0 text-xs text-muted">
        {closure.active
          ? `Fechado em ${dateLabel(closure.closedAt)} por ${closure.closedBy} · banco ${formatBRL(closure.reportedBalanceCents)}`
          : `Reaberto em ${dateLabel(closure.reopenedAt!)} por ${closure.reopenedBy}`}
      </p>
      {onReopen && (
        <button
          type="button"
          data-needs-online
          onClick={onReopen}
          className="flex h-11 shrink-0 items-center rounded-full border border-line bg-surface-2 px-4 text-xs font-semibold hover:border-accent/60"
        >
          Reabrir mês
        </button>
      )}
    </div>
  )
}
