/**
 * Mês de competência no formato `YYYY-MM` (string), usado por conta.
 *
 * Funções puras, sem `Date`: o fuso do servidor nunca interfere. Quem precisa
 * do "mês atual" passa a data de hoje (`YYYY-MM-DD`) como parâmetro.
 */

export type YearMonth = string

export class InvalidYearMonthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidYearMonthError'
  }
}

const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/
const ISO_DATE = /^(\d{4})-(0[1-9]|1[0-2])-(\d{2})$/

export function isYearMonth(value: unknown): value is YearMonth {
  return typeof value === 'string' && YEAR_MONTH.test(value)
}

export function assertYearMonth(value: unknown, label = 'mês'): asserts value is YearMonth {
  if (!isYearMonth(value)) {
    throw new InvalidYearMonthError(
      `${label} deve estar no formato AAAA-MM, recebido: ${String(value)}`
    )
  }
}

/** Posição absoluta do mês: anos * 12 + (mês - 1). */
function toIndex(month: YearMonth): number {
  const [year, m] = month.split('-').map(Number)
  return year * 12 + (m - 1)
}

function fromIndex(index: number): YearMonth {
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`
}

/** `addMonths('2026-11', 2)` -> `2027-01`. Aceita valores negativos. */
export function addMonths(month: YearMonth, delta: number): YearMonth {
  assertYearMonth(month)
  if (!Number.isInteger(delta)) {
    throw new InvalidYearMonthError(`deslocamento deve ser inteiro, recebido: ${String(delta)}`)
  }
  const index = toIndex(month) + delta
  if (index < 0 || index >= 10_000 * 12) {
    throw new InvalidYearMonthError(`mês fora do intervalo 0000-01 a 9999-12: ${month} ${delta}`)
  }
  return fromIndex(index)
}

export function subtractMonths(month: YearMonth, delta: number): YearMonth {
  return addMonths(month, -delta)
}

/** Meses de `from` até `to`: `diffMonths('2026-01', '2026-03')` -> 2; negativo se `to` for antes. */
export function diffMonths(from: YearMonth, to: YearMonth): number {
  assertYearMonth(from, 'mês inicial')
  assertYearMonth(to, 'mês final')
  return toIndex(to) - toIndex(from)
}

/** Compara dois meses: negativo, zero ou positivo, como `Array.sort`. */
export function compareMonths(a: YearMonth, b: YearMonth): number {
  return diffMonths(b, a)
}

/** Mês de uma data `YYYY-MM-DD`: `monthOfDate('2026-11-27')` -> `2026-11`. */
export function monthOfDate(date: string): YearMonth {
  const match = ISO_DATE.exec(date)
  if (!match) {
    throw new InvalidYearMonthError(
      `data deve estar no formato AAAA-MM-DD, recebido: ${String(date)}`
    )
  }
  const day = Number(match[3])
  if (day < 1 || day > daysInMonth(Number(match[1]), Number(match[2]))) {
    throw new InvalidYearMonthError(`data inexistente: ${date}`)
  }
  return `${match[1]}-${match[2]}`
}

/** Mês atual a partir da data de hoje, recebida como parâmetro para ser testável. */
export function currentMonth(today: string): YearMonth {
  return monthOfDate(today)
}

/** Lista os meses de `from` a `to`, inclusive. Vazia se `to` vier antes de `from`. */
export function monthRange(from: YearMonth, to: YearMonth): YearMonth[] {
  const count = diffMonths(from, to) + 1
  return Array.from({ length: Math.max(count, 0) }, (_, i) => addMonths(from, i))
}

/** Último dia do mês, `YYYY-MM-DD`: `lastDayOfMonth('2026-02')` -> `2026-02-28`. */
export function lastDayOfMonth(month: YearMonth): string {
  assertYearMonth(month)
  const days = daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))
  return `${month}-${String(days).padStart(2, '0')}`
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    return leap ? 29 : 28
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}
