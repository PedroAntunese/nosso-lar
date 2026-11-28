import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import Entry from '#models/entry'
import { coupleAccounts, toAccountCards, toEntryRow } from '#utils/account_queries'
import { pendingClosuresOf } from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
import { roomsSummary } from '#utils/dashboard_queries'
import { goalView } from '#utils/goal_queries'
import { sumCents } from '#utils/money'

/**
 * Painel (módulo 7): total guardado (D22), meta, contas, pendências de fechamento,
 * cômodos e os últimos lançamentos. Tudo filtrado pelo casal do usuário logado.
 */
export default class DashboardController {
  async index({ inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const userId = auth.getUserOrFail().id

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
      // Soma dos saldos das contas ativas: o mesmo número de "já investido" da meta.
      totalCents: sumCents(accounts.map((account) => account.balanceCents)),
      accounts,
      goal,
      pendingClosures: await pendingClosuresOf(coupleId, DateTime.now().toISODate()!),
      rooms: await roomsSummary(coupleId),
      recentEntries: recent.map((entry) => toEntryRow(entry, names.get(entry.accountId)!, userId)),
    })
  }
}
