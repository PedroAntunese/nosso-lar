import { DateTime } from 'luxon'
import { BaseModel, column, hasMany, hasOne } from '@adonisjs/lucid/orm'
import type { HasMany, HasOne } from '@adonisjs/lucid/types/relations'
import Account from '#models/account'
import Goal from '#models/goal'
import User from '#models/user'

/** O casal: dono de todos os dados de negócio (D07). Tem no máximo 2 pessoas. */
export default class Couple extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @hasMany(() => User)
  declare users: HasMany<typeof User>

  @hasMany(() => Account)
  declare accounts: HasMany<typeof Account>

  @hasOne(() => Goal)
  declare goal: HasOne<typeof Goal>
}
