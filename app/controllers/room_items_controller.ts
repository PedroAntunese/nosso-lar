import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import RoomItemPhoto from '#models/room_item_photo'
import RoomItem from '#models/room_item'
import RoomItemQuote from '#models/room_item_quote'
import { MAX_PHOTOS_PER_ITEM } from '#services/photo_storage'
import { findItem, findRoom } from '#services/room_access'
import { deleteItem } from '#services/room_deletion'
import { lowestQuote, lowestQuoteIds, paidAmount } from '#services/room_progress'
import { currentCoupleId } from '#utils/couple'
import { purchaseValidator, roomItemValidator } from '#validators/room'

/** Itens e serviços de um cômodo (D18). */
export default class RoomItemsController {
  async store(ctx: HttpContext) {
    const room = await findRoom(currentCoupleId(ctx), Number(ctx.params.id))
    const data = await ctx.request.validateUsing(roomItemValidator)

    const item = await RoomItem.create({
      roomId: room.id,
      name: data.name,
      kind: data.kind,
      priority: data.priority,
      productUrl: data.productUrl ?? null,
      amountCents: data.amount ?? null,
    })
    return ctx.response.redirect().toRoute('items.show', { id: item.id })
  }

  async show(ctx: HttpContext) {
    const coupleId = currentCoupleId(ctx)
    const item = await findItem(coupleId, Number(ctx.params.id))
    const room = await findRoom(coupleId, item.roomId)

    const quotes = await RoomItemQuote.query().where('room_item_id', item.id).orderBy('id')
    const photos = await RoomItemPhoto.query()
      .where('room_item_id', item.id)
      .orderBy([{ column: 'position' }, { column: 'id' }])

    const lowestIds = lowestQuoteIds(quotes)
    const purchased = item.purchasedAt !== null

    return ctx.inertia.render('item', {
      room: { id: room.id, name: room.name },
      item: {
        id: item.id,
        name: item.name,
        kind: item.kind,
        priority: item.priority,
        productUrl: item.productUrl,
        amountCents: item.amountCents,
        purchased,
        purchasedOn: item.purchasedAt?.toISODate() ?? null,
        chosenQuoteId: item.chosenQuoteId,
        paidCents: purchased ? paidAmount(item, quotes) : null,
      },
      photos: photos.map((photo) => ({ id: photo.id })),
      maxPhotos: MAX_PHOTOS_PER_ITEM,
      lowestQuoteCents: lowestQuote(quotes)?.amountCents ?? null,
      quotes: quotes.map((quote) => ({
        id: quote.id,
        supplier: quote.supplier,
        amountCents: quote.amountCents,
        url: quote.url,
        note: quote.note,
        isLowest: lowestIds.includes(quote.id),
        isChosen: quote.id === item.chosenQuoteId,
      })),
    })
  }

  async update(ctx: HttpContext) {
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))
    const data = await ctx.request.validateUsing(roomItemValidator)

    item.merge({
      name: data.name,
      kind: data.kind,
      priority: data.priority,
      productUrl: data.productUrl ?? null,
      amountCents: data.amount ?? null,
    })
    await item.save()
    return ctx.response.redirect().back()
  }

  async destroy(ctx: HttpContext) {
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))
    const roomId = item.roomId
    await deleteItem(item)
    return ctx.response.redirect().toRoute('rooms.show', { id: roomId })
  }

  /** Marca como comprado, opcionalmente fechando um dos orçamentos do item. */
  async purchase(ctx: HttpContext) {
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))
    const { quoteId } = await ctx.request.validateUsing(purchaseValidator)

    if (quoteId) {
      const quote = await RoomItemQuote.query()
        .where('id', quoteId)
        .where('room_item_id', item.id)
        .first()
      if (!quote) {
        ctx.session.flashErrors({ quoteId: 'Escolha um orçamento deste item.' })
        return ctx.response.redirect().back()
      }
    }

    item.merge({ purchasedAt: DateTime.now(), chosenQuoteId: quoteId ?? null })
    await item.save()
    return ctx.response.redirect().back()
  }

  async unpurchase(ctx: HttpContext) {
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))
    item.merge({ purchasedAt: null, chosenQuoteId: null })
    await item.save()
    return ctx.response.redirect().back()
  }
}
