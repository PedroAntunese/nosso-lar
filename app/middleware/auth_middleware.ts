import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Authenticators } from '@adonisjs/auth/types'

/**
 * Auth middleware is used authenticate HTTP requests and deny
 * access to unauthenticated users.
 *
 * Visitante em `/` vai para a tela de boas-vindas; em qualquer outra rota
 * protegida, para o login.
 */
export default class AuthMiddleware {
  async handle(
    ctx: HttpContext,
    next: NextFn,
    options: {
      guards?: (keyof Authenticators)[]
    } = {}
  ) {
    const loginRoute = ctx.request.url() === '/' ? '/boas-vindas' : '/entrar'
    await ctx.auth.authenticateUsing(options.guards, { loginRoute })
    return next()
  }
}
