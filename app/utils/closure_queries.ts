import type Account from '#models/account'
import MonthlyClosure from '#models/monthly_closure'
import { pendingMonth, type ActiveClosure } from '#services/closure_flow'
import { closedMonthsByAccount, coupleAccounts } from '#utils/account_queries'
import type { PendingClosureData } from '#utils/view_types'
import type { YearMonth } from '#utils/year_month'

/** Todos os fechamentos da conta (inclusive reabertos), com quem fechou e reabriu. */
export function closuresOfAccount(accountId: number): Promise<MonthlyClosure[]> {
  return MonthlyClosure.query()
    .where('account_id', accountId)
    .preload('closer')
    .preload('reopener')
    .orderBy('month', 'desc')
}

/** Fechamentos em vigor (não reabertos), no formato que `closure_flow` espera. */
export function activeClosuresOf(closures: readonly MonthlyClosure[]): ActiveClosure[] {
  return closures
    .filter((closure) => closure.reopenedAt === null)
    .map((closure) => ({
      month: closure.month,
      reportedBalanceCents: closure.reportedBalanceCents,
    }))
}

/** Mês pendente de uma conta, ou `null` (ver `pendingMonth`). */
export function pendingMonthOf(
  account: Account,
  closedMonths: readonly YearMonth[],
  today: string
): YearMonth | null {
  return pendingMonth({
    trackingSince: account.trackingSince,
    archived: account.archivedAt !== null,
    closedMonths,
    today,
  })
}

/** Contas ativas do casal com mês pendente de fechamento (uma linha por conta). */
export async function pendingClosuresOf(
  coupleId: number,
  today: string
): Promise<PendingClosureData[]> {
  const accounts = await coupleAccounts(coupleId, { archived: false })
  const closed = await closedMonthsByAccount(accounts.map((account) => account.id))

  const pending: PendingClosureData[] = []
  for (const account of accounts) {
    const month = pendingMonthOf(account, closed.get(account.id) ?? [], today)
    if (month) {
      pending.push({
        accountId: account.id,
        accountName: account.name,
        color: account.color,
        month,
      })
    }
  }
  return pending
}
