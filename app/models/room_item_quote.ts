import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import RoomItem from '#models/room_item'
import type { Cents } from '#utils/money'

/** Orçamento de um item, para comparar fornecedores (D18). */
export default class RoomItemQuote extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare roomItemId: number

  @column()
  declare supplier: string

  @column()
  declare amountCents: Cents

  @column()
  declare url: string | null

  @column()
  declare note: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => RoomItem)
  declare item: BelongsTo<typeof RoomItem>
}
