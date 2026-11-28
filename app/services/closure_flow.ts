/**
 * Fluxo do fechamento mensal (decisões D12, D14, D15, D21, D25 e D26, e o
 * provisório P01).
 *
 * Funções puras, sem banco e sem relógio: quem chama carrega a conta e os
 * fechamentos e passa a data de hoje (`YYYY-MM-DD`). A conferência em si
 * (`reconcileClosure`) fica em `closure_reconciliation.ts`.
 *
 * "Fechado" aqui é sempre fechamento em vigor: um mês reaberto não entra em
 * `closedMonths` nem em `closures`.
 */

import type { Cents } from '#utils/money'
import {
  addMonths,
  assertYearMonth,
  compareMonths,
  currentMonth,
  lastDayOfMonth,
  type YearMonth,
} from '#utils/year_month'

/** Fechamento em vigor: só o que o mês seguinte precisa dele. */
export interface ActiveClosure {
  month: YearMonth
  /** Saldo que o casal informou ao fechar; vira o saldo inicial do mês seguinte. */
  reportedBalanceCents: Cents
}

/** `2026-11` -> `11/2026` */
function monthText(month: YearMonth): string {
  return `${month.slice(5, 7)}/${month.slice(0, 4)}`
}

/** `2026-11-30` -> `30/11/2026` */
function dateText(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
}

/**
 * Próximo mês a fechar: o mês de início da conta ou, depois, o primeiro mês
 * sem fechamento. Como os meses fecham em ordem (D26) e a reabertura é em
 * cascata (P01), os fechados são sempre seguidos desde o início, e isso é o
 * mês seguinte ao último fechado.
 */
export function nextMonthToClose(input: {
  trackingSince: YearMonth
  closedMonths: readonly YearMonth[]
}): YearMonth {
  assertYearMonth(input.trackingSince, 'mês de início')
  let month = input.trackingSince
  while (input.closedMonths.includes(month)) month = addMonths(month, 1)
  return month
}

/**
 * Saldo inicial do mês (D21): o saldo informado no fechamento do mês anterior
 * ou, no mês de início, o saldo inicial da conta. `null` se o mês anterior não
 * está fechado (ou o mês é anterior ao início): ainda não há ponto de partida.
 */
export function openingBalanceFor(input: {
  month: YearMonth
  trackingSince: YearMonth
  accountOpeningBalanceCents: Cents
  closures: readonly ActiveClosure[]
}): Cents | null {
  const { month, trackingSince, accountOpeningBalanceCents, closures } = input
  assertYearMonth(month)
  assertYearMonth(trackingSince, 'mês de início')

  const order = compareMonths(month, trackingSince)
  if (order < 0) return null
  if (order === 0) return accountOpeningBalanceCents

  const previous = addMonths(month, -1)
  return closures.find((closure) => closure.month === previous)?.reportedBalanceCents ?? null
}

export type CloseBlockReason =
  'account_archived' | 'before_tracking' | 'already_closed' | 'previous_open' | 'month_not_ended'

export type CloseCheckResult =
  { allowed: true } | { allowed: false; reason: CloseBlockReason; message: string }

export interface CloseCheckInput {
  month: YearMonth
  /** Hoje, `YYYY-MM-DD`. */
  today: string
  account: { trackingSince: YearMonth; archived: boolean }
  closedMonths: readonly YearMonth[]
}

function blocked(reason: CloseBlockReason, message: string): CloseCheckResult {
  return { allowed: false, reason, message }
}

/**
 * Pode fechar este mês? Em ordem (D26); mês atual só a partir do último dia
 * (e mês futuro nunca); conta arquivada não tem pendência (D25).
 */
export function checkCloseMonth(input: CloseCheckInput): CloseCheckResult {
  const { month, today, account, closedMonths } = input
  assertYearMonth(month)
  currentMonth(today)

  if (account.archived) {
    return blocked(
      'account_archived',
      'Esta conta está arquivada e não tem meses a fechar. Desarquive a conta para continuar.'
    )
  }

  if (compareMonths(month, account.trackingSince) < 0) {
    return blocked(
      'before_tracking',
      `O mês ${monthText(month)} é anterior ao início da conta (${monthText(account.trackingSince)}).`
    )
  }

  if (closedMonths.includes(month)) {
    return blocked('already_closed', `O mês ${monthText(month)} já está fechado.`)
  }

  if (month !== account.trackingSince) {
    const previous = addMonths(month, -1)
    if (!closedMonths.includes(previous)) {
      return blocked(
        'previous_open',
        `Feche ${monthText(previous)} antes: os meses fecham em ordem, e o saldo inicial de ${monthText(month)} vem do fechamento anterior.`
      )
    }
  }

  const lastDay = lastDayOfMonth(month)
  if (today < lastDay) {
    return blocked(
      'month_not_ended',
      `O mês ${monthText(month)} só pode ser fechado a partir de ${dateText(lastDay)}.`
    )
  }

  return { allowed: true }
}

/**
 * Mês pendente de uma conta: o próximo a fechar, se já pode ser fechado.
 * Conta arquivada e conta cujo próximo mês ainda não terminou não têm pendência.
 */
export function pendingMonth(input: {
  trackingSince: YearMonth
  archived: boolean
  closedMonths: readonly YearMonth[]
  today: string
}): YearMonth | null {
  const month = nextMonthToClose(input)
  const result = checkCloseMonth({
    month,
    today: input.today,
    account: { trackingSince: input.trackingSince, archived: input.archived },
    closedMonths: input.closedMonths,
  })
  return result.allowed ? month : null
}

/**
 * Reabertura em cascata (P01): reabrir M reabre também os meses seguintes
 * fechados, em ordem crescente (M primeiro). Vazio se M não está fechado.
 */
export function monthsToReopen(month: YearMonth, closedMonths: readonly YearMonth[]): YearMonth[] {
  assertYearMonth(month)
  if (!closedMonths.includes(month)) return []
  return closedMonths
    .filter((closed) => compareMonths(closed, month) >= 0)
    .toSorted((a, b) => compareMonths(a, b))
}
