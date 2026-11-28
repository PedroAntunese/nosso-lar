import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Couple from '#models/couple'
import User from '#models/user'
import { signupValidator } from '#validators/auth'

/** Cadastro (D28): cria o usuário e um casal novo com ele dentro. */
export default class RegistrationsController {
  async create({ inertia }: HttpContext) {
    return inertia.render('cadastro')
  }

  async store({ request, response, auth }: HttpContext) {
    const data = await request.validateUsing(signupValidator)

    const user = await db.transaction(async (trx) => {
      const couple = await Couple.create({}, { client: trx })
      return User.create({ ...data, coupleId: couple.id }, { client: trx })
    })

    await auth.use('web').login(user)
    return response.redirect().toRoute('dashboard')
  }
}
