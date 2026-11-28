import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type Room from '#models/room'
import type RoomItem from '#models/room_item'
import { removePhotoFiles } from '#services/photo_storage'

/**
 * Apaga itens com tudo que depende deles: orçamentos e fotos (registros e
 * arquivos). As linhas saem numa transação; os arquivos só depois dela, para
 * nunca perder arquivo de uma exclusão desfeita.
 */

async function deleteItemRows(
  trx: TransactionClientContract,
  itemIds: number[]
): Promise<string[]> {
  if (itemIds.length === 0) return []
  const photos = await trx.from('room_item_photos').whereIn('room_item_id', itemIds).select('path')
  await trx.from('room_item_photos').whereIn('room_item_id', itemIds).delete()
  await trx.from('room_item_quotes').whereIn('room_item_id', itemIds).delete()
  await trx.from('room_items').whereIn('id', itemIds).delete()
  return photos.map((photo) => photo.path as string)
}

export async function deleteItem(item: RoomItem): Promise<void> {
  const files = await db.transaction((trx) => deleteItemRows(trx, [item.id]))
  await removePhotoFiles(files)
}

/** Apaga o cômodo, seus itens, orçamentos e fotos (D30). Devolve quantos itens foram apagados. */
export async function deleteRoom(room: Room): Promise<number> {
  const { itemsCount, photoFiles } = await db.transaction(async (trx) => {
    const items = await trx.from('room_items').where('room_id', room.id).select('id')
    const itemIds = items.map((item) => item.id as number)
    const names = await deleteItemRows(trx, itemIds)
    await trx.from('rooms').where('id', room.id).delete()
    return { itemsCount: itemIds.length, photoFiles: names }
  })
  await removePhotoFiles(photoFiles)
  return itemsCount
}
