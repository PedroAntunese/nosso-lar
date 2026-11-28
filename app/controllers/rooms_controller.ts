import type { HttpContext } from '@adonisjs/core/http'

/** Cômodos. A T5 implementa. */
export default class RoomsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('comodos')
  }
}
