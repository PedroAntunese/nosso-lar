import db from '@adonisjs/lucid/services/db'
import Account from '#models/account'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import { computeBalance } from '#services/account_balance'
import { lastClosedMonth } from '#services/account_statement'
import type { EntryType } from '#services/closure_reconciliation'
import type { Cents } from '#utils/money'
import type { AccountCardData, EntryRowData } from '#utils/view_types'
import type { YearMonth } from '#utils/year_month'

/** Conta do casal, ou 404: conta de outro casal nunca é encontrada. */
export function findAccountOrFail(coupleId: number, id: number): Promise<Account> {
  return Account.query().where('couple_id', coupleId).where('id', id).firstOrFail()
}

/** Lançamento do casal (pela conta), ou 404. */
export function findEntryOrFail(coupleId: number, id: number): Promise<Entry> {
  return Entry.query()
    .where('id', id)
    .whereHas('account', (query) => query.where('couple_id', coupleId))
    .firstOrFail()
}

/**
 * Meses fechados por conta (D14). Um fechamento reaberto (`reopened_at`
 * preenchido) não conta como fechado.
 */
export async function closedMonthsByAccount(
  accountIds: readonly number[]
): Promise<Map<number, YearMonth[]>> {
  const result = new Map<number, YearMonth[]>(accountIds.map((id) => [id, []]))
  if (accountIds.length === 0) return result

  const closures = await MonthlyClosure.query()
    .whereIn('account_id', [...accountIds])
    .whereNull('reopened_at')
    .select('account_id', 'month')
  for (const closure of closures) result.get(closure.accountId)?.push(closure.month)
  return result
}

export async function closedMonthsOf(accountId: number): Promise<YearMonth[]> {
  const byAccount = await closedMonthsByAccount([accountId])
  return byAccount.get(accountId) ?? []
}

/** Saldo de cada conta: saldo inicial + aportes + rendimentos − saques (D09, D21). */
export async function balancesByAccount(accounts: readonly Account[]): Promise<Map<number, Cents>> {
  const totals = new Map<number, { type: EntryType; amountCents: Cents }[]>()
  if (accounts.length > 0) {
    const rows = await db
      .from('entries')
      .whereIn(
        'account_id',
        accounts.map((account) => account.id)
      )
      .groupBy('account_id', 'type')
      .select('account_id', 'type')
      .sum('amount_cents as total')
    for (const row of rows) {
      totals.set(row.account_id, [
        ...(totals.get(row.account_id) ?? []),
        { type: row.type as EntryType, amountCents: Number(row.total) },
      ])
    }
  }

  return new Map(
    accounts.map((account) => [
      account.id,
      // Somas por tipo valem como lançamentos: o saldo é só uma soma.
      computeBalance({
        openingBalanceCents: account.openingBalanceCents,
        entries: totals.get(account.id) ?? [],
      }),
    ])
  )
}

export async function accountBalance(account: Account): Promise<Cents> {
  const balances = await balancesByAccount([account])
  return balances.get(account.id)!
}

export async function toAccountCards(accounts: readonly Account[]): Promise<AccountCardData[]> {
  const [balances, closed] = await Promise.all([
    balancesByAccount(accounts),
    closedMonthsByAccount(accounts.map((account) => account.id)),
  ])
  return accounts.map((account) => ({
    id: account.id,
    name: account.name,
    institution: account.institution,
    color: account.color,
    balanceCents: balances.get(account.id)!,
    lastClosedMonth: lastClosedMonth(closed.get(account.id) ?? []),
  }))
}

/** Contas do casal, ativas ou arquivadas, em ordem de criação. */
export function coupleAccounts(coupleId: number, { archived }: { archived: boolean }) {
  const query = Account.query().where('couple_id', coupleId).orderBy('id')
  return archived ? query.whereNotNull('archived_at') : query.whereNull('archived_at')
}

export function toEntryRow(entry: Entry, accountName: string, currentUserId: number): EntryRowData {
  return {
    id: entry.id,
    accountId: entry.accountId,
    accountName,
    type: entry.type,
    note: entry.note,
    title: entry.note ?? ENTRY_LABELS[entry.type],
    amountCents: entry.amountCents,
    occurredOn: entry.occurredOn.toISODate()!,
    author: entry.createdBy === currentUserId ? 'you' : 'partner',
  }
}

const ENTRY_LABELS: Record<EntryType, string> = {
  deposit: 'Aporte',
  yield: 'Rendimento',
  withdrawal: 'Saque',
}
