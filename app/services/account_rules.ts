/**
 * Regras de conta (decisões D21 e D25).
 *
 * Funções puras: quem chama carrega os dados e persiste só se `allowed`.
 */

import { computeBalance } from '#services/account_balance'
import type { ReconciliationEntry } from '#services/closure_reconciliation'
import { formatBRL, type Cents } from '#utils/money'
import { compareMonths, type YearMonth } from '#utils/year_month'

export type AccountRuleResult = { allowed: true } | { allowed: false; message: string }

const ok: AccountRuleResult = { allowed: true }

function blocked(message: string): AccountRuleResult {
  return { allowed: false, message }
}

/** `2026-11` -> `11/2026` */
function monthText(month: YearMonth): string {
  return `${month.slice(5, 7)}/${month.slice(0, 4)}`
}

/** D25: só arquiva com saldo zero. */
export function checkArchive(input: { archived: boolean; balanceCents: Cents }): AccountRuleResult {
  if (input.archived) return blocked('Esta conta já está arquivada.')
  if (input.balanceCents !== 0) {
    return blocked(
      `Só é possível arquivar uma conta com saldo zero. O saldo atual é ${formatBRL(input.balanceCents)}.`
    )
  }
  return ok
}

export interface AccountUpdateInput {
  archived: boolean
  current: { openingBalanceCents: Cents; trackingSince: YearMonth }
  next: { openingBalanceCents: Cents; trackingSince: YearMonth }
  /** Lançamentos atuais da conta. */
  entries: readonly ReconciliationEntry[]
  /** Mês do lançamento mais antigo, ou `null` se não há lançamentos. */
  earliestEntryMonth: YearMonth | null
  /** A conta tem algum mês fechado (D21: aí o saldo inicial e o mês de início ficam travados). */
  hasClosedMonth: boolean
}

/**
 * D21: saldo inicial e mês de início só mudam enquanto a conta não tem mês
 * fechado. Também não deixam a conta com lançamento antes do início nem com
 * saldo negativo (D23).
 */
export function checkAccountUpdate(input: AccountUpdateInput): AccountRuleResult {
  const { archived, current, next, entries, earliestEntryMonth, hasClosedMonth } = input

  if (archived) return blocked('Esta conta está arquivada. Desarquive a conta para editar.')

  const changesOpening =
    next.openingBalanceCents !== current.openingBalanceCents ||
    next.trackingSince !== current.trackingSince

  if (!changesOpening) return ok

  if (hasClosedMonth) {
    return blocked(
      'O saldo inicial e o mês de início não podem mudar depois que a conta tem um mês fechado.'
    )
  }

  if (earliestEntryMonth && compareMonths(earliestEntryMonth, next.trackingSince) < 0) {
    return blocked(
      `Há lançamentos em ${monthText(earliestEntryMonth)}, antes do mês de início informado.`
    )
  }

  const balanceCents = computeBalance({ openingBalanceCents: next.openingBalanceCents, entries })
  if (balanceCents < 0) {
    return blocked(
      `Com este saldo inicial a conta ficaria com saldo negativo (${formatBRL(balanceCents)}).`
    )
  }

  return ok
}
