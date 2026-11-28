import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'monthly_closures'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('account_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('accounts')
        .onDelete('CASCADE')
      table.string('month', 7).notNullable()

      // Totais gravados para o histórico não mudar depois de uma reabertura
      table.integer('opening_balance_cents').notNullable()
      table.integer('deposits_cents').notNullable()
      table.integer('yields_cents').notNullable()
      table.integer('withdrawals_cents').notNullable()
      table.integer('expected_balance_cents').notNullable()
      table.integer('reported_balance_cents').notNullable()
      table.integer('difference_cents').notNullable()

      table.timestamp('closed_at').notNullable()
      table
        .integer('closed_by')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')
      table.timestamp('reopened_at').nullable()
      table
        .integer('reopened_by')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['account_id', 'month'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
