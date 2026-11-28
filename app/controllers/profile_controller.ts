import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { initialsOf } from '#utils/initials'

/**
 * Meu perfil: dados de quem está logado, o perfil do par (ou o convite, se o par
 * ainda não entrou) e o botão de sair.
 */
export default class ProfileController {
  async show({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const partner = await User.query()
      .where('couple_id', user.coupleId)
      .whereNot('id', user.id)
      .first()

    return inertia.render('perfil', {
      me: {
        fullName: user.fullName,
        email: user.email,
        initials: initialsOf(user.fullName, user.email),
        memberSince: user.createdAt.toISODate()!,
      },
      partner: partner
        ? {
            fullName: partner.fullName,
            email: partner.email,
            initials: initialsOf(partner.fullName, partner.email),
            memberSince: partner.createdAt.toISODate()!,
          }
        : null,
    })
  }
}
