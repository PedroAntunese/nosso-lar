import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Account from '#models/account'
import User from '#models/user'
import type { EntryType } from '#services/closure_reconciliation'
import type { Cents } from '#utils/money'

/** Lançamento manual: aporte, rendimento ou saque (D10). */
export default class Entry extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare accountId: number

  @column()
  declare type: EntryType

  /** Sempre positivo; o tipo define o sinal no saldo. */
  @column()
  declare amountCents: Cents

  /** Data do lançamento; o mês de competência sai dela. */
  @column.date()
  declare occurredOn: DateTime

  @column()
  declare note: string | null

  @column()
  declare createdBy: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Account)
  declare account: BelongsTo<typeof Account>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare author: BelongsTo<typeof User>
}
