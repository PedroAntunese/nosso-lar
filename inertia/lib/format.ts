import { formatBRL, parseBRL } from '../../app/utils/money'

export { formatBRL, parseBRL }

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** `2026-11` -> `nov` */
export function monthShort(yearMonth: string): string {
  return MONTHS[Number(yearMonth.slice(5, 7)) - 1]
}

/** `2026-11` -> `nov/2026` */
export function monthLabel(yearMonth: string): string {
  return `${monthShort(yearMonth)}/${yearMonth.slice(0, 4)}`
}

/** `2026-11-25` -> `25 nov` */
export function dayMonth(date: string): string {
  return `${Number(date.slice(8, 10))} ${monthShort(date)}`
}

/** Entrada com `+`, saída com `−`: o sinal nunca depende só da cor. */
export function formatSigned(type: 'deposit' | 'yield' | 'withdrawal', cents: number): string {
  return `${type === 'withdrawal' ? '−' : '+'} ${formatBRL(cents)}`
}

/** `123456` -> `1.234,56`, para preencher um campo de valor em reais. */
export function centsToField(cents: number): string {
  const reais = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${reais},${String(cents % 100).padStart(2, '0')}`
}
