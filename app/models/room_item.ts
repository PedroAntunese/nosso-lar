import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Room from '#models/room'
import RoomItemPhoto from '#models/room_item_photo'
import RoomItemQuote from '#models/room_item_quote'
import type { Cents } from '#utils/money'

export type RoomItemKind = 'product' | 'service'
export type RoomItemPriority = 'high' | 'medium' | 'low'

export const ROOM_ITEM_KINDS: readonly RoomItemKind[] = ['product', 'service']
export const ROOM_ITEM_PRIORITIES: readonly RoomItemPriority[] = ['high', 'medium', 'low']

/** Item ou serviço de um cômodo (D18). */
export default class RoomItem extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare roomId: number

  @column()
  declare kind: RoomItemKind

  @column()
  declare name: string

  @column()
  declare priority: RoomItemPriority

  @column()
  declare productUrl: string | null

  /** Valor opcional, em centavos. Não entra no saldo das contas nem na meta. */
  @column()
  declare amountCents: Cents | null

  /** Preenchido quando o item foi comprado. */
  @column.dateTime()
  declare purchasedAt: DateTime | null

  /** Orçamento escolhido ao comprar; o valor pago passa a ser o dele. */
  @column()
  declare chosenQuoteId: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Room)
  declare room: BelongsTo<typeof Room>

  @hasMany(() => RoomItemQuote)
  declare quotes: HasMany<typeof RoomItemQuote>

  @hasMany(() => RoomItemPhoto)
  declare photos: HasMany<typeof RoomItemPhoto>
}
