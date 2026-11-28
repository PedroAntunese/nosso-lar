import type { Cents } from '#utils/money'

/**
 * Regras puras dos cômodos (D19). Sem banco e sem HTTP: o controller carrega
 * os itens e chama estas funções.
 */

export interface ProgressItem {
  purchased: boolean
}

export interface Progress {
  total: number
  purchased: number
  /** Inteiro de 0 a 100. */
  percent: number
}

/**
 * Progresso = itens comprados ÷ total de itens, em % (D19).
 *
 * - Sem itens, 0% (nunca divide por zero).
 * - Arredonda para o inteiro mais próximo, mas só mostra 100% quando **tudo**
 *   foi comprado: 199 de 200 aparece como 99%, não como 100%.
 */
export function progressOf(items: readonly ProgressItem[]): Progress {
  const total = items.length
  const purchased = items.filter((item) => item.purchased).length
  if (total === 0) return { total, purchased, percent: 0 }
  if (purchased === total) return { total, purchased, percent: 100 }
  const percent = Math.min(99, Math.round((purchased / total) * 100))
  return { total, purchased, percent }
}

/** Progresso geral: soma os itens de todos os cômodos, não tira média das porcentagens. */
export function overallProgress(rooms: readonly { items: readonly ProgressItem[] }[]): Progress {
  return progressOf(rooms.flatMap((room) => room.items))
}

export interface QuoteLike {
  id: number
  amountCents: Cents
}

/** Orçamento de menor valor; em empate, o mais antigo (menor id). `null` sem orçamentos. */
export function lowestQuote<T extends QuoteLike>(quotes: readonly T[]): T | null {
  let lowest: T | null = null
  for (const quote of quotes) {
    if (
      lowest === null ||
      quote.amountCents < lowest.amountCents ||
      (quote.amountCents === lowest.amountCents && quote.id < lowest.id)
    ) {
      lowest = quote
    }
  }
  return lowest
}

/**
 * Ids a destacar como "menor orçamento": todos os que empatam no menor valor.
 * Com um orçamento só não há o que comparar, então nada é destacado.
 */
export function lowestQuoteIds(quotes: readonly QuoteLike[]): number[] {
  if (quotes.length < 2) return []
  const lowest = lowestQuote(quotes)
  if (!lowest) return []
  return quotes.filter((quote) => quote.amountCents === lowest.amountCents).map((q) => q.id)
}

/**
 * Valor pago de um item comprado: o do orçamento escolhido; sem orçamento
 * escolhido, o valor do próprio item (que pode ser nulo).
 */
export function paidAmount(
  item: { amountCents: Cents | null; chosenQuoteId: number | null },
  quotes: readonly QuoteLike[]
): Cents | null {
  if (item.chosenQuoteId !== null) {
    const chosen = quotes.find((quote) => quote.id === item.chosenQuoteId)
    if (chosen) return chosen.amountCents
  }
  return item.amountCents
}

export type MoveDirection = 'up' | 'down'

/**
 * Ordem depois de subir ou descer um elemento uma posição. Na ponta, ou com
 * id desconhecido, devolve a mesma ordem.
 */
export function moveId(ids: readonly number[], id: number, direction: MoveDirection): number[] {
  const result = [...ids]
  const from = result.indexOf(id)
  if (from === -1) return result
  const to = direction === 'up' ? from - 1 : from + 1
  if (to < 0 || to >= result.length) return result
  ;[result[from], result[to]] = [result[to], result[from]]
  return result
}
