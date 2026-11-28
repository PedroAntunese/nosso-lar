import type { EntryRowData } from '../../app/utils/view_types'

/**
 * Cor de cada tipo de lançamento, igual em todas as telas: aporte em verde, rendimento
 * em azul, saque em vermelho. A cor nunca vem sozinha: sempre com sinal +/− e ícone.
 */
export const ENTRY_TONE: Record<EntryRowData['type'], { text: string; circle: string }> = {
  deposit: { text: 'text-positive', circle: 'bg-positive/15 text-positive' },
  yield: { text: 'text-yield', circle: 'bg-yield/15 text-yield' },
  withdrawal: { text: 'text-negative', circle: 'bg-negative/15 text-negative' },
}
