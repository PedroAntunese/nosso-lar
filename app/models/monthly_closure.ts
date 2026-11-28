import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Account from '#models/account'
import User from '#models/user'
import type { Cents } from '#utils/money'
import type { YearMonth } from '#utils/year_month'

/**
 * Fechamento de um mês de uma conta (D12). Os totais ficam gravados para o
 * histórico não mudar se algo for alterado depois de uma reabertura.
 * Único por (`account_id`, `month`).
 */
export default class MonthlyClosure extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare accountId: number

  @column()
  declare month: YearMonth

  @column()
  declare openingBalanceCents: Cents

  @column()
  declare depositsCents: Cents

  @column()
  declare yieldsCents: Cents

  @column()
  declare withdrawalsCents: Cents

  @column()
  declare expectedBalanceCents: Cents

  @column()
  declare reportedBalanceCents: Cents

  @column()
  declare differenceCents: Cents

  @column.dateTime()
  declare closedAt: DateTime

  @column()
  declare closedBy: number

  @column.dateTime()
  declare reopenedAt: DateTime | null

  @column()
  declare reopenedBy: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Account)
  declare account: BelongsTo<typeof Account>

  @belongsTo(() => User, { foreignKey: 'closedBy' })
  declare closer: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'reopenedBy' })
  declare reopener: BelongsTo<typeof User>
}
