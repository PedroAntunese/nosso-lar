/**
 * Extrato de uma conta: lançamentos agrupados por mês, com totais por tipo e
 * a situação do mês (aberto ou fechado). Função pura.
 */

import { sumCents, type Cents } from '#utils/money'
import { compareMonths, monthOfDate, type YearMonth } from '#utils/year_month'
import type { EntryType } from '#services/closure_reconciliation'

export interface StatementEntry {
  type: EntryType
  amountCents: Cents
  /** `YYYY-MM-DD` */
  occurredOn: string
}

export interface StatementMonth<T extends StatementEntry> {
  month: YearMonth
  closed: boolean
  depositsCents: Cents
  yieldsCents: Cents
  withdrawalsCents: Cents
  /** Do mais recente para o mais antigo. */
  entries: T[]
}

export interface StatementInput<T extends StatementEntry> {
  entries: readonly T[]
  closedMonths: readonly YearMonth[]
  /** Mês de hoje: sempre aparece, mesmo sem lançamentos. */
  currentMonth: YearMonth
}

/**
 * Meses do mais recente para o mais antigo. Entram os meses com lançamento,
 * os fechados e o mês atual; meses vazios e abertos no meio ficam de fora.
 */
export function buildStatement<T extends StatementEntry>(
  input: StatementInput<T>
): StatementMonth<T>[] {
  const byMonth = new Map<YearMonth, T[]>()
  for (const entry of input.entries) {
    const month = monthOfDate(entry.occurredOn)
    byMonth.set(month, [...(byMonth.get(month) ?? []), entry])
  }

  const months = new Set<YearMonth>([input.currentMonth, ...byMonth.keys(), ...input.closedMonths])
  const sorted = [...months].sort((a, b) => compareMonths(b, a))

  return sorted.map((month) => {
    const entries = (byMonth.get(month) ?? []).toSorted((a, b) =>
      a.occurredOn === b.occurredOn ? 0 : a.occurredOn < b.occurredOn ? 1 : -1
    )
    const total = (type: EntryType) =>
      sumCents(entries.filter((e) => e.type === type).map((e) => e.amountCents))
    return {
      month,
      closed: input.closedMonths.includes(month),
      depositsCents: total('deposit'),
      yieldsCents: total('yield'),
      withdrawalsCents: total('withdrawal'),
      entries,
    }
  })
}

/** Último mês fechado (o maior), ou `null`. */
export function lastClosedMonth(closedMonths: readonly YearMonth[]): YearMonth | null {
  if (closedMonths.length === 0) return null
  return closedMonths.reduce((a, b) => (compareMonths(a, b) >= 0 ? a : b))
}
