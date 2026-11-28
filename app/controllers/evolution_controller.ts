import type { HttpContext } from '@adonisjs/core/http'
import Entry from '#models/entry'
import { coupleAccounts, toEntryRow } from '#utils/account_queries'
import { currentCoupleId } from '#utils/couple'
import { evolutionOf } from '#utils/dashboard_queries'

/**
 * Evolução do total guardado (módulo 7): histórico mês a mês calculado dos lançamentos
 * (`services/evolution.ts`) e a lista de lançamentos das contas ativas do casal.
 */
export default class EvolutionController {
  async index({ inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const userId = auth.getUserOrFail().id

    const active = await coupleAccounts(coupleId, { archived: false })
    const names = new Map(active.map((account) => [account.id, account.name]))
    const history = await evolutionOf(active)

    const entries =
      active.length === 0
        ? []
        : await Entry.query()
            .whereIn(
              'account_id',
              active.map((account) => account.id)
            )
            .orderBy('occurred_on', 'desc')
            .orderBy('id', 'desc')

    return inertia.render('evolucao', {
      hasAccounts: active.length > 0,
      history,
      entries: entries.map((entry) => toEntryRow(entry, names.get(entry.accountId)!, userId)),
    })
  }
}
