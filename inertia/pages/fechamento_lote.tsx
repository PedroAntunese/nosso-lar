import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { CircleAlert, CircleCheck } from 'lucide-react'
import type { FormEvent } from 'react'
import type BatchClosuresController from '#controllers/batch_closures_controller'
import { accountGradientStyle } from '~/components/account_card'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { FormField } from '~/components/form_field'
import { ENTRY_TONE } from '~/lib/entry_tone'
import { formatBRL, monthLabel, parseBRL } from '~/lib/format'

type Props = InferPageProps<BatchClosuresController, 'show'>
type Item = Props['items'][number]

/** Saldo digitado: vazio, inválido ou em centavos. */
function readBalance(text: string) {
  if (text.trim() === '') return { kind: 'empty' as const }
  try {
    const cents = parseBRL(text)
    return cents >= 0 ? { kind: 'ok' as const, cents } : { kind: 'invalid' as const }
  } catch {
    return { kind: 'invalid' as const }
  }
}

function formatSignedCents(cents: number): string {
  if (cents === 0) return formatBRL(0)
  return `${cents > 0 ? '+ ' : '− '}${formatBRL(Math.abs(cents))}`
}

/**
 * Fechar o mês de várias contas de uma vez: um saldo do banco por conta, diferença ao vivo,
 * e um botão só. Fecha todas ou nenhuma (o servidor confere de novo).
 */
export default function FechamentoLote({ items, toleranceCents }: Props) {
  const form = useForm({
    items: items.map((item) => ({
      accountId: item.account.id,
      month: item.month,
      reportedBalance: '',
    })),
  })
  const { data, setData, processing } = form
  const errors = form.errors as Record<string, string | undefined>

  const checks = items.map((item, index) => {
    const balance = readBalance(data.items[index]?.reportedBalance ?? '')
    const difference =
      balance.kind === 'ok' ? balance.cents - item.summary.expectedBalanceCents : null
    return {
      balance,
      difference,
      ok: difference !== null && Math.abs(difference) <= toleranceCents,
    }
  })
  const readyCount = checks.filter((check) => check.ok).length
  const canClose = items.length > 0 && readyCount === items.length

  function setBalance(index: number, value: string) {
    setData(
      'items',
      data.items.map((item, i) => (i === index ? { ...item, reportedBalance: value } : item))
    )
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (canClose) form.post('/fechar-mes')
  }

  return (
    <AppShell>
      <Head title="Fechar meses" />
      <ScreenHeader title="Fechar meses" backHref="/" />

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line px-6 py-10 text-center">
          <CircleCheck className="size-9 text-positive" aria-hidden />
          <p className="text-[15px] font-semibold">Tudo em dia</p>
          <p className="text-sm text-muted">Nenhuma das contas tem mês esperando fechamento.</p>
          <Link href="/" className="mt-2 text-sm font-medium text-accent">
            Voltar ao painel
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <p className="text-sm text-muted">
            Digite o saldo que o app de cada banco mostra. Os meses só fecham quando todas as contas
            baterem com o esperado.
          </p>

          {errors.form && (
            <p
              role="alert"
              className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {errors.form}
            </p>
          )}

          {items.map((item, index) => (
            <AccountClosure
              key={item.account.id}
              item={item}
              index={index}
              value={data.items[index]?.reportedBalance ?? ''}
              onChange={(value) => setBalance(index, value)}
              check={checks[index]}
              toleranceCents={toleranceCents}
              error={errors[`items.${index}.reportedBalance`]}
              blockError={errors[`items.${index}.form`]}
            />
          ))}

          <button
            type="submit"
            disabled={!canClose || processing}
            className="mt-2 flex h-14 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] disabled:opacity-40 disabled:shadow-none"
          >
            {processing
              ? 'Fechando…'
              : canClose
                ? `Fechar ${items.length} ${items.length === 1 ? 'mês' : 'meses'}`
                : `${readyCount} de ${items.length} ${items.length === 1 ? 'conta conferida' : 'contas conferidas'}`}
          </button>
        </form>
      )}
    </AppShell>
  )
}

function AccountClosure({
  item,
  index,
  value,
  onChange,
  check,
  toleranceCents,
  error,
  blockError,
}: {
  item: Item
  index: number
  value: string
  onChange: (value: string) => void
  check: { balance: ReturnType<typeof readBalance>; difference: number | null; ok: boolean }
  toleranceCents: number
  error?: string
  blockError?: string
}) {
  const { account, month, summary } = item
  const titleId = `closure-${index}-title`

  return (
    <section aria-labelledby={titleId} className="rounded-3xl bg-surface p-4">
      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className="size-9 shrink-0 rounded-full"
          style={accountGradientStyle(account.color)}
        />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-[15px] font-semibold">
            {account.name} · {monthLabel(month)}
          </h2>
          <p className="truncate text-xs text-muted">
            {item.entryCount === 0
              ? 'Nenhum lançamento no mês'
              : `${item.entryCount} ${item.entryCount === 1 ? 'lançamento' : 'lançamentos'} no mês`}{' '}
            ·{' '}
            <Link href={`/contas/${account.id}/fechar/${month}`} className="text-accent">
              detalhes
            </Link>
          </p>
        </div>
      </header>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <Total label="Aportes" value={`+ ${formatBRL(summary.depositsCents)}`} tone="deposit" />
        <Total label="Rendimentos" value={`+ ${formatBRL(summary.yieldsCents)}`} tone="yield" />
        <Total
          label="Saques"
          value={`− ${formatBRL(summary.withdrawalsCents)}`}
          tone="withdrawal"
        />
      </dl>
      <p className="mt-3 flex items-center justify-between rounded-2xl bg-canvas px-3 py-2.5 text-sm">
        <span className="text-muted">Saldo esperado</span>
        <span className="font-semibold tabular-nums">
          {formatBRL(summary.expectedBalanceCents)}
        </span>
      </p>

      {blockError && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {blockError}
        </p>
      )}

      <div className="mt-3">
        <FormField
          label="Saldo no banco (R$)"
          name={`items.${index}.reportedBalance`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={value}
          onChange={onChange}
          error={
            error ??
            (check.balance.kind === 'invalid'
              ? 'Informe um valor válido, como 1.234,56.'
              : undefined)
          }
        />
      </div>

      {check.difference !== null && (
        <p
          role="status"
          className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
            check.ok ? 'text-positive' : 'text-danger'
          }`}
        >
          {check.ok ? (
            <CircleCheck className="size-4 shrink-0" aria-hidden />
          ) : (
            <CircleAlert className="size-4 shrink-0" aria-hidden />
          )}
          <span>
            Diferença de <span className="tabular-nums">{formatSignedCents(check.difference)}</span>
            {check.ok ? ': pode fechar.' : `: passa de ${formatBRL(toleranceCents)}.`}
          </span>
        </p>
      )}
    </section>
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
