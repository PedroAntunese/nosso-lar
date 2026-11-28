import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'goals'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      // Uma meta por casal
      table
        .integer('couple_id')
        .unsigned()
        .notNullable()
        .unique()
        .references('id')
        .inTable('couples')
        .onDelete('RESTRICT')
      table.integer('target_cents').notNullable()
      table.string('mode').notNullable().checkIn(['by_date', 'by_monthly_amount'])
      // Só no modo por data-alvo (YYYY-MM)
      table.string('target_month', 7).nullable()
      // Só no modo por valor mensal
      table.integer('monthly_amount_cents').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.check('?? > 0', ['target_cents'], 'goals_target_positive')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
