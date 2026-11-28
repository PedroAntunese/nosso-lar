import { DateTime } from 'luxon'
import Account from '#models/account'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import type User from '#models/user'
import type { EntryType } from '#services/closure_reconciliation'
import { AccountFactory } from '#database/factories/account_factory'
import { UserFactory } from '#database/factories/user_factory'

/** Usuário num casal novo. */
export function createUser() {
  return UserFactory.with('couple').create()
}

/** Conta do casal do usuário, por padrão com início em 2026-01 e saldo inicial zero. */
export function createAccount(user: User, attributes: Partial<Account> = {}) {
  return AccountFactory.merge({ coupleId: user.coupleId, ...attributes }).create()
}

export function createEntry(
  account: Account,
  user: User,
  type: EntryType,
  amountCents: number,
  occurredOn = '2026-03-10',
  note: string | null = null
) {
  return Entry.create({
    accountId: account.id,
    type,
    amountCents,
    occurredOn: DateTime.fromISO(occurredOn),
    note,
    createdBy: user.id,
  })
}

/** Fechamento de um mês (os totais não importam para estes testes). */
export function closeMonth(account: Account, user: User, month: string, reopened = false) {
  return MonthlyClosure.create({
    accountId: account.id,
    month,
    openingBalanceCents: 0,
    depositsCents: 0,
    yieldsCents: 0,
    withdrawalsCents: 0,
    expectedBalanceCents: 0,
    reportedBalanceCents: 0,
    differenceCents: 0,
    closedAt: DateTime.fromISO(`${month}-28T12:00:00`),
    closedBy: user.id,
    reopenedAt: reopened ? DateTime.fromISO(`${month}-29T12:00:00`) : null,
    reopenedBy: reopened ? user.id : null,
  })
}
