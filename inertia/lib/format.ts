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

/** `2026-11-28T14:05:00.000-03:00` -> `28/11/2026` (no relógio do aparelho). */
export function dateLabel(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** `123456` -> `1.234,56`, para preencher um campo de valor em reais. */
export function centsToField(cents: number): string {
  const reais = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${reais},${String(cents % 100).padStart(2, '0')}`
}

/** `2026-11-28T17:05:00.000Z` -> `28/11/2026 14:05` (no relógio do aparelho). */
export function dateTimeLabel(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${dateLabel(iso)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
