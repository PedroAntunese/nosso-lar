import type { HttpContext } from '@adonisjs/core/http'
import { errors } from '@adonisjs/auth'
import User from '#models/user'
import { loginValidator } from '#validators/auth'

/** Entrar e sair, por e-mail e senha, em sessão (D28). */
export default class SessionsController {
  async create({ inertia }: HttpContext) {
    return inertia.render('entrar')
  }

  async store({ request, response, auth, session }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)

    try {
      const user = await User.verifyCredentials(email, password)
      await auth.use('web').login(user)
    } catch (error) {
      if (error instanceof errors.E_INVALID_CREDENTIALS) {
        // Mesma mensagem para e-mail desconhecido e senha errada.
        session.flashErrors({ email: 'E-mail ou senha incorretos.' })
        session.flashOnly(['email'])
        return response.redirect().back()
      }
      throw error
    }

    return response.redirect().toRoute('dashboard')
  }

  async destroy({ response, auth }: HttpContext) {
    await auth.use('web').logout()
    return response.redirect().toRoute('welcome')
  }
}
