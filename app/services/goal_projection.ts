/**
 * Projeção da meta do apartamento (decisão D16 e módulo 05).
 *
 * Função pura, sem banco. Também é importada pela tela `/meta` para a prévia ao
 * vivo, por isso usa imports relativos (o front não resolve os aliases `#`).
 *
 * Contagem de meses (a mesma nos dois modos): o mês atual conta. Com data-alvo
 * igual ao mês atual restam 1 mês; guardando o valor mensal já neste mês, 1 mês
 * necessário prevê o próprio mês atual.
 */

import { assertCents, InvalidMoneyError, type Cents } from '../utils/money.js'
import { addMonths, assertYearMonth, diffMonths, type YearMonth } from '../utils/year_month.js'

export type GoalMode = 'by_date' | 'by_monthly_amount'

/**
 * - `achieved`: já investido ≥ meta.
 * - `overdue`: por data-alvo, a data já passou e ainda falta dinheiro.
 * - `on_track`: o resto.
 */
export type GoalStatus = 'achieved' | 'overdue' | 'on_track'

export type GoalProjectionInput =
  | {
      targetCents: Cents
      investedCents: Cents
      currentMonth: YearMonth
      mode: 'by_date'
      targetMonth: YearMonth
    }
  | {
      targetCents: Cents
      investedCents: Cents
      currentMonth: YearMonth
      mode: 'by_monthly_amount'
      monthlyAmountCents: Cents
    }

export interface GoalProjection {
  mode: GoalMode
  status: GoalStatus
  /** `meta − já investido`, nunca negativo. */
  remainingCents: Cents
  /** Inteiro de 0 a 100. Só chega a 100 quando a meta é atingida. */
  percent: number
  /** Por data-alvo: meses do mês atual ao mês-alvo, inclusive (0 se a data venceu). */
  monthsLeft: number | null
  /** Por data-alvo: quanto guardar por mês, arredondado para cima. `null` se vencida. */
  monthlyNeededCents: Cents | null
  /** Por valor mensal: `⌈falta ÷ valor mensal⌉` (0 se atingida). */
  monthsNeeded: number | null
  /** Por valor mensal: mês em que a meta é atingida. `null` se já atingida. */
  projectedMonth: YearMonth | null
}

/** Divisão inteira arredondada para cima, só com inteiros. */
function ceilDiv(numerator: number, denominator: number): number {
  return Math.floor((numerator + denominator - 1) / denominator)
}

export function projectGoal(input: GoalProjectionInput): GoalProjection {
  assertCents(input.targetCents, 'meta')
  assertCents(input.investedCents, 'já investido')
  assertYearMonth(input.currentMonth, 'mês atual')
  if (input.targetCents <= 0) {
    throw new InvalidMoneyError(`meta deve ser maior que zero, recebido ${input.targetCents}`)
  }
  if (input.investedCents < 0) {
    throw new InvalidMoneyError(
      `já investido não pode ser negativo, recebido ${input.investedCents}`
    )
  }

  const remainingCents = Math.max(input.targetCents - input.investedCents, 0)
  const achieved = remainingCents === 0
  // `floor` evita mostrar 100% antes de a meta ser atingida (como em P05).
  const percent = achieved ? 100 : Math.floor((input.investedCents * 100) / input.targetCents)

  const base = {
    mode: input.mode,
    remainingCents,
    percent,
    monthsLeft: null,
    monthlyNeededCents: null,
    monthsNeeded: null,
    projectedMonth: null,
  } satisfies Omit<GoalProjection, 'status'>

  if (input.mode === 'by_date') {
    assertYearMonth(input.targetMonth, 'mês-alvo')
    const monthsLeft = Math.max(diffMonths(input.currentMonth, input.targetMonth) + 1, 0)

    if (achieved) {
      return { ...base, status: 'achieved', monthsLeft, monthlyNeededCents: 0 }
    }
    if (monthsLeft === 0) {
      return { ...base, status: 'overdue', monthsLeft: 0 }
    }
    return {
      ...base,
      status: 'on_track',
      monthsLeft,
      monthlyNeededCents: ceilDiv(remainingCents, monthsLeft),
    }
  }

  assertCents(input.monthlyAmountCents, 'valor mensal')
  if (input.monthlyAmountCents <= 0) {
    throw new InvalidMoneyError(
      `valor mensal deve ser maior que zero, recebido ${input.monthlyAmountCents}`
    )
  }
  if (achieved) {
    return { ...base, status: 'achieved', monthsNeeded: 0 }
  }
  const monthsNeeded = ceilDiv(remainingCents, input.monthlyAmountCents)
  return {
    ...base,
    status: 'on_track',
    monthsNeeded,
    projectedMonth: addMonths(input.currentMonth, monthsNeeded - 1),
  }
}
