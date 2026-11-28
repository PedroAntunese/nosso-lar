import { DateTime } from 'luxon'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type Account from '#models/account'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import {
  checkCloseMonth,
  openingBalanceFor,
  pendingMonth,
  type ActiveClosure,
} from '#services/closure_flow'
import {
  CLOSURE_TOLERANCE_CENTS,
  reconcileClosure,
  type ReconciliationEntry,
  type ReconciliationResult,
} from '#services/closure_reconciliation'
import { closedMonthsByAccount, coupleAccounts } from '#utils/account_queries'
import { formatBRL, type Cents } from '#utils/money'
import type { PendingClosureData } from '#utils/view_types'
import { monthOfDate, type YearMonth } from '#utils/year_month'

/** Todos os fechamentos da conta (inclusive reabertos), com quem fechou e reabriu. */
export function closuresOfAccount(accountId: number): Promise<MonthlyClosure[]> {
  return MonthlyClosure.query()
    .where('account_id', accountId)
    .preload('closer')
    .preload('reopener')
    .orderBy('month', 'desc')
}

/** Fechamentos em vigor (não reabertos), no formato que `closure_flow` espera. */
export function activeClosuresOf(closures: readonly MonthlyClosure[]): ActiveClosure[] {
  return closures
    .filter((closure) => closure.reopenedAt === null)
    .map((closure) => ({
      month: closure.month,
      reportedBalanceCents: closure.reportedBalanceCents,
    }))
}

/** Mês pendente de uma conta, ou `null` (ver `pendingMonth`). */
export function pendingMonthOf(
  account: Account,
  closedMonths: readonly YearMonth[],
  today: string
): YearMonth | null {
  return pendingMonth({
    trackingSince: account.trackingSince,
    archived: account.archivedAt !== null,
    closedMonths,
    today,
  })
}

/** Contas ativas do casal com mês pendente de fechamento (uma linha por conta). */
export async function pendingClosuresOf(
  coupleId: number,
  today: string
): Promise<PendingClosureData[]> {
  const accounts = await coupleAccounts(coupleId, { archived: false })
  const closed = await closedMonthsByAccount(accounts.map((account) => account.id))

  const pending: PendingClosureData[] = []
  for (const account of accounts) {
    const month = pendingMonthOf(account, closed.get(account.id) ?? [], today)
    if (month) {
      pending.push({
        accountId: account.id,
        accountName: account.name,
        color: account.color,
        month,
      })
    }
  }
  return pending
}

/** `2026-11` -> `11/2026` */
function monthText(month: YearMonth): string {
  return `${month.slice(5, 7)}/${month.slice(0, 4)}`
}

/** Totais de um mês pronto para fechar (antes do saldo do banco). */
export interface ClosureSummary {
  openingBalanceCents: Cents
  depositsCents: Cents
  yieldsCents: Cents
  withdrawalsCents: Cents
  expectedBalanceCents: Cents
}

/** Mês que pode ser fechado agora: saldo inicial, lançamentos do mês e totais. */
export interface ReadyClosure {
  allowed: true
  account: Account
  month: YearMonth
  /** Todos os fechamentos da conta, inclusive reabertos (reabrir e fechar reaproveita a linha). */
  closures: MonthlyClosure[]
  openingBalanceCents: Cents
  monthEntries: ReconciliationEntry[]
  summary: ClosureSummary
}

export type ClosurePreparation = ReadyClosure | { allowed: false; message: string }

/**
 * Tudo que fechar `month` da conta precisa, ou o motivo de não poder: meses em ordem (D26),
 * mês terminado, conta ativa (D25) e saldo inicial conhecido (D21). Serve à tela de um mês e
 * ao fechamento de várias contas.
 */
export async function prepareClosure(
  account: Account,
  month: YearMonth,
  today: string
): Promise<ClosurePreparation> {
  const [closures, entries] = await Promise.all([
    closuresOfAccount(account.id),
    Entry.query().where('account_id', account.id).select('type', 'amount_cents', 'occurred_on'),
  ])
  const active = activeClosuresOf(closures)

  const check = checkCloseMonth({
    month,
    today,
    account: { trackingSince: account.trackingSince, archived: account.archivedAt !== null },
    closedMonths: active.map((closure) => closure.month),
  })
  if (!check.allowed) return { allowed: false, message: check.message }

  const openingBalanceCents = openingBalanceFor({
    month,
    trackingSince: account.trackingSince,
    accountOpeningBalanceCents: account.openingBalanceCents,
    closures: active,
  })
  if (openingBalanceCents === null) {
    return { allowed: false, message: `Feche o mês anterior a ${monthText(month)} antes.` }
  }

  const monthEntries = entries
    .filter((entry) => monthOfDate(entry.occurredOn.toISODate()!) === month)
    .map((entry) => ({ type: entry.type, amountCents: entry.amountCents }))
  // O saldo informado só entra na diferença; aqui interessam os totais do mês.
  const totals = reconcileClosure({
    openingBalanceCents,
    entries: monthEntries,
    reportedBalanceCents: openingBalanceCents,
  })

  return {
    allowed: true,
    account,
    month,
    closures,
    openingBalanceCents,
    monthEntries,
    summary: {
      openingBalanceCents,
      depositsCents: totals.depositsCents,
      yieldsCents: totals.yieldsCents,
      withdrawalsCents: totals.withdrawalsCents,
      expectedBalanceCents: totals.expectedBalanceCents,
    },
  }
}

/** Confere o saldo do banco com o esperado (D13). */
export function reconcileReady(ready: ReadyClosure, reportedBalanceCents: Cents) {
  return reconcileClosure({
    openingBalanceCents: ready.openingBalanceCents,
    entries: ready.monthEntries,
    reportedBalanceCents,
  })
}

/** Mensagem de diferença acima da tolerância, igual em todas as telas. */
export function toleranceMessage(result: ReconciliationResult): string {
  return `A diferença de ${formatBRL(Math.abs(result.differenceCents))} passa de ${formatBRL(CLOSURE_TOLERANCE_CENTS)}. Confira os lançamentos do mês e o saldo do banco.`
}

/**
 * Grava o fechamento já conferido (`result.canClose`). Fechar de novo um mês reaberto
 * reaproveita a linha e limpa a reabertura (P12).
 */
export async function saveClosure(
  ready: ReadyClosure,
  result: ReconciliationResult,
  closedBy: number,
  client?: TransactionClientContract
): Promise<void> {
  const values = {
    openingBalanceCents: result.openingBalanceCents,
    depositsCents: result.depositsCents,
    yieldsCents: result.yieldsCents,
    withdrawalsCents: result.withdrawalsCents,
    expectedBalanceCents: result.expectedBalanceCents,
    reportedBalanceCents: result.reportedBalanceCents,
    differenceCents: result.differenceCents,
    closedAt: DateTime.now(),
    closedBy,
    reopenedAt: null,
    reopenedBy: null,
  }
  const reopened = ready.closures.find((closure) => closure.month === ready.month)
  if (reopened) {
    if (client) reopened.useTransaction(client)
    reopened.merge(values)
    await reopened.save()
  } else {
    await MonthlyClosure.create(
      { accountId: ready.account.id, month: ready.month, ...values },
      { client }
    )
  }
}
