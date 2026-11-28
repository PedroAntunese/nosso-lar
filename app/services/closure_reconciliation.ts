/**
 * Conferência do fechamento mensal de uma conta (decisão D13).
 *
 *   esperado  = saldo inicial + aportes + rendimentos − saques
 *   diferença = saldo informado − esperado
 *   fecha se |diferença| ≤ tolerância (R$ 0,05)
 *
 * Função pura: recebe o saldo inicial do mês, os lançamentos do mês e o saldo
 * que o casal leu no banco. Não sabe de onde vem o saldo inicial (fechamento
 * anterior ou saldo de abertura da conta, ponto em aberto 1) nem filtra
 * lançamentos por mês: isso é papel de quem chama.
 */

import { assertCents, InvalidMoneyError, type Cents } from '#utils/money'

/** R$ 0,05 */
export const CLOSURE_TOLERANCE_CENTS: Cents = 5

export type EntryType = 'deposit' | 'yield' | 'withdrawal'

export interface ReconciliationEntry {
  type: EntryType
  /** Sempre positivo; o tipo define se soma ou subtrai. */
  amountCents: Cents
}

export interface ReconciliationInput {
  openingBalanceCents: Cents
  entries: readonly ReconciliationEntry[]
  reportedBalanceCents: Cents
}

export interface ReconciliationResult {
  openingBalanceCents: Cents
  depositsCents: Cents
  yieldsCents: Cents
  withdrawalsCents: Cents
  expectedBalanceCents: Cents
  reportedBalanceCents: Cents
  /** Positivo: o banco tem mais do que o app calculou (ex.: rendimento não lançado). */
  differenceCents: Cents
  canClose: boolean
}

export function reconcileClosure(input: ReconciliationInput): ReconciliationResult {
  const { openingBalanceCents, entries, reportedBalanceCents } = input
  assertCents(openingBalanceCents, 'saldo inicial')
  assertCents(reportedBalanceCents, 'saldo informado')

  const totals: Record<EntryType, Cents> = { deposit: 0, yield: 0, withdrawal: 0 }

  entries.forEach((entry, index) => {
    if (!Object.hasOwn(totals, entry.type)) {
      throw new InvalidMoneyError(`lançamento ${index}: tipo desconhecido "${String(entry.type)}"`)
    }
    assertCents(entry.amountCents, `lançamento ${index}`)
    if (entry.amountCents <= 0) {
      throw new InvalidMoneyError(
        `lançamento ${index}: valor deve ser positivo, recebido ${entry.amountCents}`
      )
    }
    totals[entry.type] += entry.amountCents
  })

  const expectedBalanceCents =
    openingBalanceCents + totals.deposit + totals.yield - totals.withdrawal
  const differenceCents = reportedBalanceCents - expectedBalanceCents

  assertCents(expectedBalanceCents, 'saldo esperado')
  assertCents(differenceCents, 'diferença')

  return {
    openingBalanceCents,
    depositsCents: totals.deposit,
    yieldsCents: totals.yield,
    withdrawalsCents: totals.withdrawal,
    expectedBalanceCents,
    reportedBalanceCents,
    differenceCents,
    canClose: Math.abs(differenceCents) <= CLOSURE_TOLERANCE_CENTS,
  }
}
