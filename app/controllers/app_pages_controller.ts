import type { HttpContext } from '@adonisjs/core/http'
import { demoSnapshot } from '#services/demo_data'

/**
 * Telas do protótipo visual, alimentadas por dados fictícios
 * (`#services/demo_data`) até os módulos reais existirem.
 */
export default class AppPagesController {
  async welcome({ inertia }: HttpContext) {
    return inertia.render('boas_vindas')
  }

  async dashboard({ inertia }: HttpContext) {
    const { totalCents, accounts, entries, goal } = demoSnapshot()
    return inertia.render('painel', {
      totalCents,
      accounts,
      goal,
      recentEntries: entries.slice(0, 6),
    })
  }

  async accounts({ inertia }: HttpContext) {
    const { totalCents, accounts } = demoSnapshot()
    return inertia.render('contas', { totalCents, accounts })
  }

  async evolution({ inertia }: HttpContext) {
    const { history, entries } = demoSnapshot()
    return inertia.render('evolucao', { history, entries })
  }

  async rooms({ inertia }: HttpContext) {
    return inertia.render('comodos')
  }
}
