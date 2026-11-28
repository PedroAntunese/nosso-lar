/**
 * Formatos que o servidor envia às telas de contas e lançamentos. Os
 * componentes de tela importam só os tipos daqui.
 */

import type { EntryType } from '#services/closure_reconciliation'
import type { CardColor } from '#utils/card_color'
import type { Cents } from '#utils/money'

/** Cor do cartão, `#rrggbb`. */
export type AccountColor = CardColor

export interface AccountCardData {
  id: number
  name: string
  institution: string | null
  color: AccountColor
  balanceCents: Cents
  /** Último mês fechado, `YYYY-MM`, ou `null` se nenhum. */
  lastClosedMonth: string | null
}

export interface EntryRowData {
  id: number
  accountId: number
  accountName: string
  type: EntryType
  /** Observação do lançamento ou, se não houver, o nome do tipo. */
  title: string
  /** Observação digitada, sem o texto de reserva (usada ao editar). */
  note?: string | null
  amountCents: Cents
  /** `YYYY-MM-DD` */
  occurredOn: string
  author: 'you' | 'partner'
}

/** Conta com mês pendente de fechamento (lista do botão "Fechar mês"). */
export interface PendingClosureData {
  accountId: number
  accountName: string
  color: AccountColor
  /** Mês a fechar, `YYYY-MM`. */
  month: string
}
