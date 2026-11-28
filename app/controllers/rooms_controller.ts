import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import RoomItemPhoto from '#models/room_item_photo'
import RoomItemQuote from '#models/room_item_quote'
import { findRoom } from '#services/room_access'
import { deleteRoom } from '#services/room_deletion'
import {
  lowestQuote,
  moveId,
  overallProgress,
  paidAmount,
  progressOf,
} from '#services/room_progress'
import { currentCoupleId } from '#utils/couple'
import { roomValidator } from '#validators/room'

/** Cômodos (D17): lista, criar, renomear, reordenar, excluir e a tela de cada cômodo. */
export default class RoomsController {
  async index(ctx: HttpContext) {
    const coupleId = currentCoupleId(ctx)
    const rooms = await Room.query()
      .where('couple_id', coupleId)
      .orderBy([{ column: 'position' }, { column: 'id' }])
    const items = await RoomItem.query()
      .whereIn(
        'room_id',
        rooms.map((room) => room.id)
      )
      .select('id', 'room_id', 'purchased_at')

    const withItems = rooms.map((room) => ({
      room,
      items: items
        .filter((item) => item.roomId === room.id)
        .map((item) => ({ purchased: item.purchasedAt !== null })),
    }))

    return ctx.inertia.render('comodos', {
      overall: overallProgress(withItems),
      rooms: withItems.map(({ room, items: roomItems }) => ({
        id: room.id,
        name: room.name,
        ...progressOf(roomItems),
      })),
    })
  }

  async store(ctx: HttpContext) {
    const coupleId = currentCoupleId(ctx)
    const { name } = await ctx.request.validateUsing(roomValidator)

    const last = await db.from('rooms').where('couple_id', coupleId).max('position as max').first()
    const position = last?.max === null || last?.max === undefined ? 0 : Number(last.max) + 1
    const room = await Room.create({ coupleId, name, position })

    return ctx.response.redirect().toRoute('rooms.show', { id: room.id })
  }

  async show(ctx: HttpContext) {
    const room = await findRoom(currentCoupleId(ctx), Number(ctx.params.id))

    const items = await RoomItem.query().where('room_id', room.id).orderBy('id')
    const itemIds = items.map((item) => item.id)
    const quotes = await RoomItemQuote.query().whereIn('room_item_id', itemIds)
    const photos = await RoomItemPhoto.query()
      .whereIn('room_item_id', itemIds)
      .orderBy([{ column: 'position' }, { column: 'id' }])

    const itemsView = items.map((item) => {
      const itemQuotes = quotes.filter((quote) => quote.roomItemId === item.id)
      const purchased = item.purchasedAt !== null
      return {
        id: item.id,
        name: item.name,
        kind: item.kind,
        priority: item.priority,
        amountCents: item.amountCents,
        purchased,
        paidCents: purchased ? paidAmount(item, itemQuotes) : null,
        lowestQuoteCents: lowestQuote(itemQuotes)?.amountCents ?? null,
        quotesCount: itemQuotes.length,
        photoId: photos.find((photo) => photo.roomItemId === item.id)?.id ?? null,
      }
    })

    return ctx.inertia.render('comodo', {
      room: { id: room.id, name: room.name },
      progress: progressOf(itemsView),
      items: itemsView,
    })
  }

  async update(ctx: HttpContext) {
    const room = await findRoom(currentCoupleId(ctx), Number(ctx.params.id))
    const { name } = await ctx.request.validateUsing(roomValidator)
    room.merge({ name })
    await room.save()
    return ctx.response.redirect().back()
  }

  /** Sobe ou desce o cômodo uma posição na lista. */
  async move(ctx: HttpContext) {
    const coupleId = currentCoupleId(ctx)
    const room = await findRoom(coupleId, Number(ctx.params.id))
    const direction = ctx.request.input('direction')
    if (direction !== 'up' && direction !== 'down') {
      return ctx.response.badRequest({ message: 'Direção inválida.' })
    }

    const rooms = await Room.query()
      .where('couple_id', coupleId)
      .orderBy([{ column: 'position' }, { column: 'id' }])
    const order = moveId(
      rooms.map((item) => item.id),
      room.id,
      direction
    )

    // Regrava as posições como 0..n-1, o que também conserta lacunas deixadas por exclusões.
    await db.transaction(async (trx) => {
      for (const [position, id] of order.entries()) {
        await trx.from('rooms').where('id', id).where('couple_id', coupleId).update({ position })
      }
    })
    return ctx.response.redirect().back()
  }

  async destroy(ctx: HttpContext) {
    const room = await findRoom(currentCoupleId(ctx), Number(ctx.params.id))
    await deleteRoom(room)
    return ctx.response.redirect().toRoute('rooms')
  }
}
