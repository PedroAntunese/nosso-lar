import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { CircleAlert, CircleCheck, Lock } from 'lucide-react'
import { useMemo, type FormEvent, type ReactNode } from 'react'
import type ClosuresController from '#controllers/closures_controller'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { FormField } from '~/components/form_field'
import { ENTRY_TONE } from '~/lib/entry_tone'
import { dateLabel, formatBRL, monthLabel, parseBRL } from '~/lib/format'

type Props = InferPageProps<ClosuresController, 'show'>

export default function Fechamento({
  account,
  month,
  status,
  blockMessage,
  summary,
  closure,
  toleranceCents,
  entryCount,
}: Props) {
  const form = useForm({ reportedBalance: '' })
  const { data, setData, processing, errors } = form
  // `form` não é um campo: guarda os bloqueios gerais (ex.: mês fora de ordem).
  const formError = (errors as Record<string, string | undefined>).form

  const reported = useMemo(() => {
    if (data.reportedBalance.trim() === '') return { kind: 'empty' as const }
    try {
      return { kind: 'ok' as const, cents: parseBRL(data.reportedBalance) }
    } catch {
      return { kind: 'invalid' as const }
    }
  }, [data.reportedBalance])

  const backHref = `/contas/${account.id}`
  const difference =
    summary && reported.kind === 'ok' ? reported.cents - summary.expectedBalanceCents : null
  const canClose =
    status === 'ready' &&
    difference !== null &&
    reported.kind === 'ok' &&
    reported.cents >= 0 &&
    Math.abs(difference) <= toleranceCents

  function submit(event: FormEvent) {
    event.preventDefault()
    if (canClose) form.post(`/contas/${account.id}/fechar/${month}`)
  }

  return (
    <AppShell>
      <Head title={`Fechar ${monthLabel(month)}`} />
      <ScreenHeader title="Fechar mês" backHref={backHref} />

      <p className="text-sm text-muted">
        {account.name}
        {account.institution ? ` · ${account.institution}` : ''}
      </p>
      <p className="mt-0.5 text-[28px] leading-tight font-bold tracking-tight">
        {monthLabel(month)}
      </p>

      {status === 'blocked' && (
        <div role="alert" className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">Este mês ainda não pode ser fechado</p>
          <p className="mt-1 text-sm text-muted">{blockMessage}</p>
          <Link
            href={backHref}
            className="mt-4 flex h-12 items-center justify-center rounded-full border border-line bg-surface-2 text-sm font-semibold hover:border-accent/60"
          >
            Voltar à conta
          </Link>
        </div>
      )}

      {summary && (
        <dl className="mt-6 overflow-hidden rounded-2xl bg-surface text-sm">
          <Line label="Saldo inicial" value={formatBRL(summary.openingBalanceCents)} />
          <Line label="Aportes" value={`+ ${formatBRL(summary.depositsCents)}`} tone="deposit" />
          <Line label="Rendimentos" value={`+ ${formatBRL(summary.yieldsCents)}`} tone="yield" />
          <Line
            label="Saques"
            value={`− ${formatBRL(summary.withdrawalsCents)}`}
            tone="withdrawal"
          />
          <Line label="Saldo esperado" value={formatBRL(summary.expectedBalanceCents)} strong />
        </dl>
      )}
      {summary && (
        <p className="mt-2 text-xs text-muted">
          {entryCount === 0
            ? 'Nenhum lançamento neste mês.'
            : `${entryCount} ${entryCount === 1 ? 'lançamento' : 'lançamentos'} neste mês.`}{' '}
          <Link href={backHref} className="font-medium text-accent">
            Ver na conta
          </Link>
        </p>
      )}

      {status === 'closed' && closure && (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-4" aria-live="polite">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4" aria-hidden />
            Mês fechado
          </p>
          <dl className="mt-3 text-sm">
            <Line label="Saldo no banco" value={formatBRL(closure.reportedBalanceCents)} bare />
            <Line label="Diferença" value={formatSignedCents(closure.differenceCents)} bare />
          </dl>
          <p className="mt-3 text-xs text-muted">
            Fechado em {dateLabel(closure.closedAt)} por {closure.closedBy}. Para corrigir, reabra o
            mês na página da conta.
          </p>
        </section>
      )}

      {status === 'ready' && (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
          {formError && (
            <p
              role="alert"
              className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {formError}
            </p>
          )}

          <FormField
            label="Saldo no banco (R$)"
            name="reportedBalance"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={data.reportedBalance}
            onChange={(value) => setData('reportedBalance', value)}
            error={
              errors.reportedBalance ??
              (reported.kind === 'invalid' ? 'Informe um valor válido, como 1.234,56.' : undefined)
            }
          />

          <Verdict
            difference={difference}
            toleranceCents={toleranceCents}
            waiting={reported.kind === 'empty'}
          />

          <button
            type="submit"
            disabled={!canClose || processing}
            className="flex h-14 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] disabled:opacity-40 disabled:shadow-none"
          >
            Fechar mês
          </button>
        </form>
      )}
    </AppShell>
  )
}

function formatSignedCents(cents: number): string {
  if (cents === 0) return formatBRL(0)
  return `${cents > 0 ? '+ ' : '− '}${formatBRL(Math.abs(cents))}`
}

/** Diferença ao vivo: dentro da tolerância pode fechar; fora, não. */
function Verdict({
  difference,
  toleranceCents,
  waiting,
}: {
  difference: number | null
  toleranceCents: number
  waiting: boolean
}) {
  if (difference === null) {
    return (
      <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">
        {waiting
          ? 'Digite o saldo que o app do banco mostra para ver a diferença.'
          : 'Corrija o valor para ver a diferença.'}
      </p>
    )
  }

  const ok = Math.abs(difference) <= toleranceCents
  const Icon = ok ? CircleCheck : CircleAlert
  return (
    <div
      role="status"
      className={`flex gap-3 rounded-2xl border px-4 py-3 text-sm ${
        ok ? 'border-positive/40 bg-positive/10' : 'border-danger/40 bg-danger/10'
      }`}
    >
      <Icon
        className={`mt-0.5 size-5 shrink-0 ${ok ? 'text-positive' : 'text-danger'}`}
        aria-hidden
      />
      <div>
        <p className="font-semibold">
          Diferença: <span className="tabular-nums">{formatSignedCents(difference)}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {ok
            ? 'Dentro da tolerância: pode fechar o mês.'
            : `Diferença acima de ${formatBRL(toleranceCents)}: o mês não fecha. ${
                difference > 0
                  ? 'O banco tem mais do que o app calculou; falta lançar um rendimento ou aporte?'
                  : 'O banco tem menos do que o app calculou; falta lançar um saque?'
              }`}
        </p>
      </div>
    </div>
  )
}

function Line({
  label,
  value,
  tone,
  strong,
  bare,
}: {
  label: string
  value: ReactNode
  /** Cor do tipo de lançamento (aporte, rendimento, saque). */
  tone?: keyof typeof ENTRY_TONE
  strong?: boolean
  /** Sem a faixa de cartão: linha solta dentro de outro bloco. */
  bare?: boolean
}) {
  return (
    <div
      className={`flex items-center justify-between ${bare ? 'py-1' : 'border-b border-line px-4 py-3 last:border-b-0'} ${
        strong ? 'bg-surface-2 font-semibold' : ''
      }`}
    >
      <dt className={strong ? '' : 'text-muted'}>{label}</dt>
      <dd className={`tabular-nums ${tone ? ENTRY_TONE[tone].text : ''}`}>{value}</dd>
    </div>
  )
}
