import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Couple from '#models/couple'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import type { Cents } from '#utils/money'
import type { YearMonth } from '#utils/year_month'

export type AccountColor = 'violet' | 'emerald' | 'blue'

export const ACCOUNT_COLORS: readonly AccountColor[] = ['violet', 'emerald', 'blue']

export default class Account extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare coupleId: number

  @column()
  declare name: string

  @column()
  declare institution: string | null

  @column()
  declare color: AccountColor

  /** Saldo inicial em centavos, inteiro ≥ 0 (D21). */
  @column()
  declare openingBalanceCents: Cents

  /** Primeiro mês acompanhado, `YYYY-MM` (D21). */
  @column()
  declare trackingSince: YearMonth

  /** Conta arquivada some do painel e não recebe lançamentos (D25). */
  @column.dateTime()
  declare archivedAt: DateTime | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  @belongsTo(() => Couple)
  declare couple: BelongsTo<typeof Couple>

  @hasMany(() => Entry)
  declare entries: HasMany<typeof Entry>

  @hasMany(() => MonthlyClosure)
  declare closures: HasMany<typeof MonthlyClosure>
}
