import type { HttpContext } from '@adonisjs/core/http'
import { demoSnapshot } from '#services/demo_data'

/** Lista de contas. Ainda usa dados fictícios; a T3 troca pelos dados reais. */
export default class AccountsController {
  async index({ inertia }: HttpContext) {
    const { totalCents, accounts } = demoSnapshot()
    return inertia.render('contas', { totalCents, accounts })
  }
}
