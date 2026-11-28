import type { HttpContext } from '@adonisjs/core/http'

/**
 * Casal do usuário logado. Toda consulta de negócio filtra por este id: um
 * casal nunca vê nem altera dado de outro. Só use em rotas atrás do middleware
 * `auth`; fora delas lança `E_UNAUTHORIZED_ACCESS`.
 *
 *   const coupleId = currentCoupleId(ctx)
 *   const accounts = await Account.query().where('couple_id', coupleId)
 */
export function currentCoupleId({ auth }: Pick<HttpContext, 'auth'>): number {
  return auth.getUserOrFail().coupleId
}
