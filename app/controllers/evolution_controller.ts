import type { HttpContext } from '@adonisjs/core/http'
import { demoSnapshot } from '#services/demo_data'

/** Evolução do total guardado. Ainda usa dados fictícios; a T7 troca pelos dados reais. */
export default class EvolutionController {
  async index({ inertia }: HttpContext) {
    const { history, entries } = demoSnapshot()
    return inertia.render('evolucao', { history, entries })
  }
}
