import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'entries'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      // Conta não é excluída (D25); se um dia for, os lançamentos vão junto.
      table
        .integer('account_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('accounts')
        .onDelete('CASCADE')
      table.string('type').notNullable().checkIn(['deposit', 'yield', 'withdrawal'])
      // Sempre positivo: o tipo define o sinal (D06, D10)
      table.integer('amount_cents').notNullable()
      table.date('occurred_on').notNullable()
      table.string('note').nullable()
      table
        .integer('created_by')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['account_id', 'occurred_on'])
      table.check('?? > 0', ['amount_cents'], 'entries_amount_positive')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
