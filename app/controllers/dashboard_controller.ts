import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import Entry from '#models/entry'
import { demoSnapshot } from '#services/demo_data'
import { coupleAccounts, toAccountCards, toEntryRow } from '#utils/account_queries'
import { pendingClosuresOf } from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
import { goalView } from '#utils/goal_queries'

/**
 * Painel. Contas e lançamentos recentes são reais (T3) e a meta também (T4); o total
 * ainda usa dado fictício, e a T7 troca pelo real.
 */
export default class DashboardController {
  async index({ inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const userId = auth.getUserOrFail().id
    const { totalCents } = demoSnapshot()

    const goal = await goalView(coupleId)
    const active = await coupleAccounts(coupleId, { archived: false })
    const accounts = await toAccountCards(active)
    const names = new Map(active.map((account) => [account.id, account.name]))

    const recent = await Entry.query()
      .whereIn(
        'account_id',
        active.map((account) => account.id)
      )
      .orderBy('occurred_on', 'desc')
      .orderBy('id', 'desc')
      .limit(6)

    return inertia.render('painel', {
      totalCents,
      accounts,
      goal,
      pendingClosures: await pendingClosuresOf(coupleId, DateTime.now().toISODate()!),
      recentEntries: recent.map((entry) => toEntryRow(entry, names.get(entry.accountId)!, userId)),
    })
  }
}
