import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'room_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('room_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('rooms')
        .onDelete('CASCADE')
      table.string('kind').notNullable().checkIn(['product', 'service'])
      table.string('name').notNullable()
      table.string('priority').notNullable().checkIn(['high', 'medium', 'low'])
      table.string('product_url').nullable()
      // D06: centavos inteiros. Valor opcional; não entra no saldo das contas nem na meta.
      table.integer('amount_cents').nullable()
      table.timestamp('purchased_at').nullable()
      // Orçamento fechado ao comprar. Sem chave estrangeira: a tabela de orçamentos vem depois.
      table.integer('chosen_quote_id').unsigned().nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['room_id'])
      table.check(
        '?? is null or ?? > 0',
        ['amount_cents', 'amount_cents'],
        'room_items_amount_positive'
      )
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
