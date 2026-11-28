import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Couple from '#models/couple'
import type { Cents } from '#utils/money'
import type { YearMonth } from '#utils/year_month'

export type GoalMode = 'by_date' | 'by_monthly_amount'

/** Meta do apartamento (D16). Uma por casal. */
export default class Goal extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare coupleId: number

  @column()
  declare targetCents: Cents

  @column()
  declare mode: GoalMode

  /** Só no modo por data-alvo. */
  @column()
  declare targetMonth: YearMonth | null

  /** Só no modo por valor mensal. */
  @column()
  declare monthlyAmountCents: Cents | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Couple)
  declare couple: BelongsTo<typeof Couple>
}
