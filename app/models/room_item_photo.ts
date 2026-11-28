import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import RoomItem from '#models/room_item'

/** Foto de um item (D29): até 3 por item, guardada em disco (D03). */
export default class RoomItemPhoto extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare roomItemId: number

  /** Nome do arquivo em `storage/uploads`. */
  @column()
  declare path: string

  @column()
  declare position: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => RoomItem)
  declare item: BelongsTo<typeof RoomItem>
}
