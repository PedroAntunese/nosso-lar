import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Couple from '#models/couple'
import RoomItem from '#models/room_item'

/** Cômodo do apartamento (D17). */
export default class Room extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare coupleId: number

  @column()
  declare name: string

  /** Ordem na lista, de cima para baixo. */
  @column()
  declare position: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Couple)
  declare couple: BelongsTo<typeof Couple>

  @hasMany(() => RoomItem)
  declare items: HasMany<typeof RoomItem>
}
