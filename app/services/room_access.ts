import Room from '#models/room'
import RoomItem from '#models/room_item'
import RoomItemPhoto from '#models/room_item_photo'
import RoomItemQuote from '#models/room_item_quote'

/**
 * Busca registros dos cômodos sempre filtrando pelo casal. Registro de outro
 * casal dá o mesmo `E_ROW_NOT_FOUND` (404) de um que não existe, sem revelar
 * que ele existe.
 */

export function findRoom(coupleId: number, id: number): Promise<Room> {
  return Room.query().where('id', id).where('couple_id', coupleId).firstOrFail()
}

export function findItem(coupleId: number, id: number): Promise<RoomItem> {
  return RoomItem.query()
    .where('id', id)
    .whereHas('room', (rooms) => rooms.where('couple_id', coupleId))
    .firstOrFail()
}

export function findQuote(coupleId: number, id: number): Promise<RoomItemQuote> {
  return RoomItemQuote.query()
    .where('id', id)
    .whereHas('item', (items) =>
      items.whereHas('room', (rooms) => rooms.where('couple_id', coupleId))
    )
    .firstOrFail()
}

export function findPhoto(coupleId: number, id: number): Promise<RoomItemPhoto> {
  return RoomItemPhoto.query()
    .where('id', id)
    .whereHas('item', (items) =>
      items.whereHas('room', (rooms) => rooms.where('couple_id', coupleId))
    )
    .firstOrFail()
}
