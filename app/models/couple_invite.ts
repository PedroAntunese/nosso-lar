import type { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Couple from '#models/couple'
import User from '#models/user'

/**
 * Convite por QR Code (D08). `tokenHash` é o SHA-256 do token; o token puro
 * só existe no QR. Vale uma vez (`usedAt`) e até `expiresAt`.
 */
export default class CoupleInvite extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare coupleId: number

  @column({ serializeAs: null })
  declare tokenHash: string

  @column()
  declare createdBy: number

  @column.dateTime()
  declare expiresAt: DateTime

  @column.dateTime()
  declare usedAt: DateTime | null

  @column()
  declare usedBy: number | null

  @belongsTo(() => Couple)
  declare couple: BelongsTo<typeof Couple>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>
}
