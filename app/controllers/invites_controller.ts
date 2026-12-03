import type { HttpContext } from '@adonisjs/core/http'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import { DateTime } from 'luxon'
import QRCode from 'qrcode'
import CoupleInvite from '#models/couple_invite'
import User from '#models/user'
import { currentCoupleId } from '#utils/couple'
import {
  checkInvite,
  COUPLE_MAX_MEMBERS,
  generateToken,
  hashToken,
  INVITE_TTL_SECONDS,
  refusalMessage,
  secondsLeft,
  type InviteRefusal,
} from '#services/couple_invite'
import { signupValidator } from '#validators/auth'

/** Convite perdido na disputa: outra aba usou o mesmo token primeiro. */
class InviteRefused extends Error {
  constructor(readonly reason: InviteRefusal) {
    super(reason)
  }
}

async function countMembers(coupleId: number, client?: TransactionClientContract) {
  const row = await (client ?? db)
    .from('users')
    .where('couple_id', coupleId)
    .count('* as total')
    .first()
  return Number(row?.total ?? 0)
}

/** Convite pelo token puro: o banco só conhece o hash. */
function findByToken(token: string, client?: TransactionClientContract) {
  return CoupleInvite.query({ client }).where('token_hash', hashToken(token)).first()
}

/**
 * Convites por QR Code (D08). `index` é a tela "Convidar" (logado); `show` e
 * `store` são a entrada pelo convite (visitante).
 */
export default class InvitesController {
  /**
   * Tela Convidar. Abrir a tela gera um convite novo e invalida o anterior:
   * o token só existe no QR, então não dá para reexibir um convite antigo.
   * "Gerar outro" recarrega esta mesma rota.
   */
  async index(ctx: HttpContext) {
    const { inertia, request, response } = ctx
    const user = ctx.auth.getUserOrFail()
    const coupleId = currentCoupleId(ctx)

    response.header('Cache-Control', 'no-store')

    if ((await countMembers(coupleId)) >= COUPLE_MAX_MEMBERS) {
      return inertia.render('convite', { full: true as const })
    }

    const token = generateToken()
    const now = DateTime.now()
    const invite = await db.transaction(async (trx) => {
      // Só um convite vale por vez: o anterior (ainda aberto) expira agora.
      const open = await CoupleInvite.query({ client: trx })
        .where('couple_id', coupleId)
        .whereNull('used_at')
      for (const old of open) {
        if (old.expiresAt > now) {
          old.expiresAt = now
          await old.save()
        }
      }

      return CoupleInvite.create(
        {
          coupleId,
          tokenHash: hashToken(token),
          createdBy: user.id,
          expiresAt: now.plus({ seconds: INVITE_TTL_SECONDS }),
        },
        { client: trx }
      )
    })

    const baseUrl = (env.get('APP_URL') ?? `${request.protocol()}://${request.host()}`).replace(
      /\/+$/,
      ''
    )
    const qrSvg = await QRCode.toString(`${baseUrl}/convite/${token}`, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      // Fundo claro: o leitor de QR precisa de contraste, mesmo no app escuro.
      color: { dark: '#0b0b0f', light: '#ffffff' },
    })

    return inertia.render('convite', {
      full: false as const,
      inviteId: invite.id,
      qrSvg,
      expiresInSeconds: secondsLeft(invite.expiresAt, now),
    })
  }

  /** Entrada pelo convite: mostra o cadastro, ou por que o convite não vale. */
  async show({ params, inertia, auth, response }: HttpContext) {
    response.header('Cache-Control', 'no-store')

    if (await auth.use('web').check()) {
      return inertia.render('convite_entrada', { state: 'logged_in' as const })
    }

    const invite = await findByToken(params.token)
    const members = invite ? await countMembers(invite.coupleId) : 0
    const check = checkInvite(invite, members, DateTime.now())

    if (!check.ok || !invite) {
      return inertia.render('convite_entrada', {
        state: 'refused' as const,
        reason: check.ok ? 'unknown' : check.reason,
        message: refusalMessage(check.ok ? 'unknown' : check.reason),
      })
    }

    const creator = await User.findOrFail(invite.createdBy)
    return inertia.render('convite_entrada', {
      state: 'ready' as const,
      token: params.token as string,
      inviterName: creator.fullName ?? 'seu par',
    })
  }

  /**
   * Cria o usuário dentro do casal do convite e consome o convite, na mesma
   * transação. O convite é consumido por um UPDATE condicional (`used_at IS
   * NULL`): se duas abas usam o mesmo token, só uma entra.
   */
  async store({ params, request, response, auth }: HttpContext) {
    if (await auth.use('web').check()) {
      return response.redirect().toPath(`/convite/${params.token}`)
    }

    const data = await request.validateUsing(signupValidator)

    try {
      const user = await db.transaction(async (trx) => {
        const invite = await findByToken(params.token, trx)
        const members = invite ? await countMembers(invite.coupleId, trx) : 0
        const check = checkInvite(invite, members, DateTime.now())
        if (!check.ok || !invite) throw new InviteRefused(check.ok ? 'unknown' : check.reason)

        const created = await User.create({ ...data, coupleId: invite.coupleId }, { client: trx })

        const claimed = await trx
          .from('couple_invites')
          .where('id', invite.id)
          .whereNull('used_at')
          .update({
            // No formato do banco em uso: no Postgres leva o fuso (sem ele valeria o da sessão).
            used_at: DateTime.now().toFormat(trx.dialect.dateTimeFormat),
            used_by: created.id,
          })
        if (!claimed) throw new InviteRefused('used')

        return created
      })

      await auth.use('web').login(user)
      return response.redirect().toRoute('dashboard')
    } catch (error) {
      if (error instanceof InviteRefused) {
        // A tela do convite mostra o motivo (o estado é lido de novo no GET).
        return response.redirect().toPath(`/convite/${params.token}`)
      }
      throw error
    }
  }
}
