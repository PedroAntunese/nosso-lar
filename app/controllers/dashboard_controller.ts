import type { HttpContext } from '@adonisjs/core/http'
import { demoSnapshot } from '#services/demo_data'

/** Painel. Ainda usa dados fictícios; a T7 troca pelos dados reais. */
export default class DashboardController {
  async index({ inertia }: HttpContext) {
    const { totalCents, accounts, entries, goal } = demoSnapshot()
    return inertia.render('painel', {
      totalCents,
      accounts,
      goal,
      recentEntries: entries.slice(0, 6),
    })
  }
}
