/**
 * Regras de lançamento (decisões D14, D21, D23 e D25).
 *
 * Função pura, sem banco: quem chama carrega a conta, os lançamentos e os
 * meses fechados, e persiste só se `allowed` for verdadeiro.
 *
 *   criar:   { add: novo }
 *   excluir: { remove: antigo }
 *   editar:  { remove: antigo, add: novo }
 */

import { balanceAfter, computeBalance } from '#services/account_balance'
import type { ReconciliationEntry } from '#services/closure_reconciliation'
import { formatBRL, type Cents } from '#utils/money'
import { compareMonths, monthOfDate, type YearMonth } from '#utils/year_month'

export type EntryBlockReason =
  'account_archived' | 'before_tracking' | 'month_closed' | 'negative_balance'

export interface EntryDraft extends ReconciliationEntry {
  /** Dia do lançamento, `YYYY-MM-DD`. */
  occurredOn: string
}

export interface EntryOperationInput {
  account: {
    openingBalanceCents: Cents
    trackingSince: YearMonth
    archived: boolean
  }
  /** Lançamentos atuais da conta (inclusive o que vai ser removido). */
  entries: readonly ReconciliationEntry[]
  /** Meses fechados da conta (D14). */
  closedMonths: readonly YearMonth[]
  remove?: EntryDraft
  add?: EntryDraft
}

export type EntryOperationResult =
  { allowed: true } | { allowed: false; reason: EntryBlockReason; message: string }

/** `2026-11` -> `11/2026` */
function monthText(month: YearMonth): string {
  return `${month.slice(5, 7)}/${month.slice(0, 4)}`
}

function blocked(reason: EntryBlockReason, message: string): EntryOperationResult {
  return { allowed: false, reason, message }
}

export function checkEntryOperation(input: EntryOperationInput): EntryOperationResult {
  const { account, entries, closedMonths, remove, add } = input

  if (account.archived) {
    return blocked(
      'account_archived',
      'Esta conta está arquivada e não recebe lançamentos. Desarquive a conta para continuar.'
    )
  }

  // D14: o mês antigo (editar, excluir) e o novo (criar, editar) precisam estar abertos.
  for (const draft of [remove, add]) {
    if (!draft) continue
    const month = monthOfDate(draft.occurredOn)
    if (closedMonths.includes(month)) {
      return blocked(
        'month_closed',
        `O mês ${monthText(month)} está fechado. Reabra o mês para criar, editar ou excluir lançamentos.`
      )
    }
  }

  // D21: não há lançamento antes do mês de início da conta.
  if (add && compareMonths(monthOfDate(add.occurredOn), account.trackingSince) < 0) {
    return blocked(
      'before_tracking',
      `A data não pode ser anterior ao mês de início da conta (${monthText(account.trackingSince)}).`
    )
  }

  // D23: nenhuma operação deixa o saldo da conta negativo.
  const { allowed, balanceCents } = balanceAfter(
    { openingBalanceCents: account.openingBalanceCents, entries },
    { remove: remove ? [remove] : undefined, add: add ? [add] : undefined }
  )
  if (!allowed) {
    const current = computeBalance({ openingBalanceCents: account.openingBalanceCents, entries })
    const isNewWithdrawal = !remove && add?.type === 'withdrawal'
    return blocked(
      'negative_balance',
      isNewWithdrawal
        ? `Saque maior que o saldo da conta (${formatBRL(current)} disponível).`
        : `Esta operação deixaria o saldo da conta negativo (${formatBRL(balanceCents)}).`
    )
  }

  return { allowed: true }
}
