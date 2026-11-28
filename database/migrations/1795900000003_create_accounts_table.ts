import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'accounts'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('couple_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('couples')
        .onDelete('RESTRICT')
      table.string('name').notNullable()
      table.string('institution').nullable()
      table.string('color').notNullable().checkIn(['violet', 'emerald', 'blue'])
      // D21: saldo inicial em centavos e mês (YYYY-MM) em que o acompanhamento começa
      table.integer('opening_balance_cents').notNullable().defaultTo(0)
      table.string('tracking_since', 7).notNullable()
      // D25: conta não é excluída, só arquivada
      table.timestamp('archived_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['couple_id'])
      table.check('?? >= 0', ['opening_balance_cents'], 'accounts_opening_balance_not_negative')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
