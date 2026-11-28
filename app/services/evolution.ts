/**
 * Evolução do total guardado, mês a mês (módulo 7, D22).
 *
 * Funções puras, sem banco: o controller carrega as contas ativas, os lançamentos e
 * os meses fechados, e esta regra devolve uma linha por mês.
 *
 *   total do mês = saldos iniciais das contas já acompanhadas
 *                  + aportes + rendimentos − saques até o fim do mês
 *
 * O histórico sai dos lançamentos (D09), não dos saldos informados nos fechamentos,
 * para o último mês bater com o "total guardado" do painel.
 */

import type { EntryType } from '#services/closure_reconciliation'
import { assertCents, type Cents } from '#utils/money'
import {
  assertYearMonth,
  compareMonths,
  monthOfDate,
  monthRange,
  type YearMonth,
} from '#utils/year_month'

export interface EvolutionAccount {
  id: number
  /** Saldo inicial (D21), entra no total a partir de `trackingSince`. */
  openingBalanceCents: Cents
  /** Primeiro mês acompanhado, `YYYY-MM`. */
  trackingSince: YearMonth
  /** Meses fechados em vigor (reabertos não contam). */
  closedMonths: readonly YearMonth[]
}

export interface EvolutionEntry {
  accountId: number
  type: EntryType
  /** Sempre positivo; o tipo define o sinal. */
  amountCents: Cents
  /** `YYYY-MM-DD` */
  occurredOn: string
}

export interface EvolutionMonth {
  month: YearMonth
  /** Total guardado no fim do mês. */
  totalCents: Cents
  /** Aportes feitos no mês. */
  depositsCents: Cents
  /** Rendimentos do mês. */
  yieldsCents: Cents
  /** Saques do mês. */
  withdrawalsCents: Cents
  /** `true` se todas as contas acompanhadas naquele mês estão fechadas nele. */
  reconciled: boolean
}

/**
 * Histórico do total guardado do menor mês de início entre as contas até `currentMonth`.
 *
 * - Sem contas, ou com todas começando depois do mês atual, devolve lista vazia.
 * - Conta só entra no total (e na conferência) a partir do seu mês de início.
 * - Lançamento anterior ao mês de início da conta (não deveria existir, D21) é somado ao
 *   primeiro mês dela, como o saldo da conta faz.
 * - Lançamento depois de `currentMonth` não entra: o gráfico termina no mês atual.
 */
export function buildEvolution(input: {
  accounts: readonly EvolutionAccount[]
  entries: readonly EvolutionEntry[]
  /** Mês atual, `YYYY-MM`. */
  currentMonth: YearMonth
}): EvolutionMonth[] {
  const { accounts, entries, currentMonth } = input
  assertYearMonth(currentMonth, 'mês atual')
  if (accounts.length === 0) return []

  const byId = new Map(accounts.map((account) => [account.id, account]))
  for (const account of accounts) {
    assertYearMonth(account.trackingSince, 'mês de início')
    assertCents(account.openingBalanceCents, 'saldo inicial')
  }

  const first = accounts.map((account) => account.trackingSince).sort(compareMonths)[0]
  const months = monthRange(first, currentMonth)
  if (months.length === 0) return []

  // Soma dos lançamentos de cada mês, por tipo.
  const perMonth = new Map<YearMonth, Record<EntryType, Cents>>()
  for (const entry of entries) {
    const account = byId.get(entry.accountId)
    if (!account) continue
    assertCents(entry.amountCents, 'lançamento')
    let month = monthOfDate(entry.occurredOn)
    if (compareMonths(month, account.trackingSince) < 0) month = account.trackingSince
    if (compareMonths(month, currentMonth) > 0) continue

    const bucket = perMonth.get(month) ?? { deposit: 0, yield: 0, withdrawal: 0 }
    bucket[entry.type] += entry.amountCents
    perMonth.set(month, bucket)
  }

  const closed = new Map(accounts.map((account) => [account.id, new Set(account.closedMonths)]))

  const result: EvolutionMonth[] = []
  let movement: Cents = 0
  for (const month of months) {
    const bucket = perMonth.get(month) ?? { deposit: 0, yield: 0, withdrawal: 0 }
    movement += bucket.deposit + bucket.yield - bucket.withdrawal

    const tracked = accounts.filter((account) => compareMonths(account.trackingSince, month) <= 0)
    const opening = tracked.reduce((sum, account) => sum + account.openingBalanceCents, 0)

    result.push({
      month,
      totalCents: opening + movement,
      depositsCents: bucket.deposit,
      yieldsCents: bucket.yield,
      withdrawalsCents: bucket.withdrawal,
      reconciled:
        tracked.length > 0 && tracked.every((account) => closed.get(account.id)!.has(month)),
    })
  }
  return result
}
