/**
 * Saldo de uma conta (decisões D09, D21, D22 e D23).
 *
 *   saldo = saldo inicial + aportes + rendimentos − saques
 *
 * Funções puras, sem banco. O saldo nunca é digitado: sai do saldo inicial da
 * conta e da soma dos lançamentos. Quem chama decide quais lançamentos entram
 * (a conta inteira, ou só até certa data).
 */

import type { ReconciliationEntry } from '#services/closure_reconciliation'
import { assertCents, InvalidMoneyError, type Cents } from '#utils/money'

export interface BalanceInput {
  /** Saldo inicial da conta (D21), inteiro ≥ 0. */
  openingBalanceCents: Cents
  entries: readonly ReconciliationEntry[]
}

/** Efeito de um lançamento no saldo: entrada com sinal positivo, saque com negativo. */
export function signedAmount(entry: ReconciliationEntry): Cents {
  assertCents(entry.amountCents, 'lançamento')
  if (entry.amountCents <= 0) {
    throw new InvalidMoneyError(
      `lançamento: valor deve ser positivo, recebido ${entry.amountCents}`
    )
  }
  switch (entry.type) {
    case 'deposit':
    case 'yield':
      return entry.amountCents
    case 'withdrawal':
      return -entry.amountCents
    default:
      throw new InvalidMoneyError(`lançamento: tipo desconhecido "${String(entry.type)}"`)
  }
}

export function computeBalance({ openingBalanceCents, entries }: BalanceInput): Cents {
  assertCents(openingBalanceCents, 'saldo inicial')
  if (openingBalanceCents < 0) {
    throw new InvalidMoneyError(
      `saldo inicial não pode ser negativo, recebido ${openingBalanceCents}`
    )
  }

  let balance = openingBalanceCents
  for (const entry of entries) {
    balance += signedAmount(entry)
  }
  assertCents(balance, 'saldo')
  return balance
}

export interface BalanceChange {
  /** Lançamentos que deixam de existir (ou o valor antigo de um lançamento editado). */
  remove?: readonly ReconciliationEntry[]
  /** Lançamentos que passam a existir (ou o valor novo de um lançamento editado). */
  add?: readonly ReconciliationEntry[]
}

export interface BalanceAfterResult {
  balanceCents: Cents
  /** `false` quando o saldo resultante é negativo: a operação é proibida (D23). */
  allowed: boolean
}

/**
 * Saldo que a conta teria depois de uma operação, para validar D23.
 *
 * `entries` são os lançamentos atuais da conta. Criar: `{ add: [novo] }`.
 * Excluir: `{ remove: [antigo] }`. Editar: `{ remove: [antigo], add: [novo] }`.
 * Os lançamentos removidos precisam estar em `entries`; senão a chamada está
 * errada e a função lança, em vez de devolver um saldo falso.
 */
export function balanceAfter(input: BalanceInput, change: BalanceChange): BalanceAfterResult {
  const remaining = [...input.entries]

  for (const removed of change.remove ?? []) {
    const index = remaining.findIndex(
      (entry) => entry.type === removed.type && entry.amountCents === removed.amountCents
    )
    if (index === -1) {
      throw new InvalidMoneyError(
        `lançamento a remover não existe na conta: ${removed.type} ${removed.amountCents}`
      )
    }
    remaining.splice(index, 1)
  }

  const balanceCents = computeBalance({
    openingBalanceCents: input.openingBalanceCents,
    entries: [...remaining, ...(change.add ?? [])],
  })

  return { balanceCents, allowed: balanceCents >= 0 }
}
