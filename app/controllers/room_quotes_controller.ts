import type { HttpContext } from '@adonisjs/core/http'
import RoomItemQuote from '#models/room_item_quote'
import { findItem, findQuote } from '#services/room_access'
import { currentCoupleId } from '#utils/couple'
import { quoteValidator } from '#validators/room'

/** Orçamentos de um item, para comparar fornecedores (D18). */
export default class RoomQuotesController {
  async store(ctx: HttpContext) {
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))
    const data = await ctx.request.validateUsing(quoteValidator)

    await RoomItemQuote.create({
      roomItemId: item.id,
      supplier: data.supplier,
      amountCents: data.amount,
      url: data.url ?? null,
      note: data.note ?? null,
    })
    return ctx.response.redirect().back()
  }

  async update(ctx: HttpContext) {
    const quote = await findQuote(currentCoupleId(ctx), Number(ctx.params.id))
    const data = await ctx.request.validateUsing(quoteValidator)

    quote.merge({
      supplier: data.supplier,
      amountCents: data.amount,
      url: data.url ?? null,
      note: data.note ?? null,
    })
    await quote.save()
    return ctx.response.redirect().back()
  }

  /** Se era o orçamento fechado, o item continua comprado, mas sem orçamento escolhido. */
  async destroy(ctx: HttpContext) {
    const coupleId = currentCoupleId(ctx)
    const quote = await findQuote(coupleId, Number(ctx.params.id))
    const item = await findItem(coupleId, quote.roomItemId)

    if (item.chosenQuoteId === quote.id) {
      item.chosenQuoteId = null
      await item.save()
    }
    await quote.delete()
    return ctx.response.redirect().back()
  }
}
