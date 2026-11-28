import type { HttpContext } from '@adonisjs/core/http'

export default class WelcomeController {
  async index({ inertia }: HttpContext) {
    return inertia.render('boas_vindas')
  }
}
