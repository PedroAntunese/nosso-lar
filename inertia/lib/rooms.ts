import { formatBRL } from './format'

export type ItemKind = 'product' | 'service'
export type ItemPriority = 'high' | 'medium' | 'low'

export const KIND_LABEL: Record<ItemKind, string> = { product: 'Produto', service: 'Serviço' }

export const PRIORITY_LABEL: Record<ItemPriority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
}

export const PRIORITIES: ItemPriority[] = ['high', 'medium', 'low']

/** Centavos como texto de campo: `289990` -> `2.899,90` (sem o "R$"). */
export function centsToInput(cents: number | null): string {
  if (cents === null) return ''
  return formatBRL(cents).replace('R$ ', '')
}
