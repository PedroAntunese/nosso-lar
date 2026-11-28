import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'room_item_quotes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('room_item_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('room_items')
        .onDelete('CASCADE')
      table.string('supplier').notNullable()
      table.integer('amount_cents').notNullable()
      table.string('url').nullable()
      table.string('note').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['room_item_id'])
      table.check('?? > 0', ['amount_cents'], 'room_item_quotes_amount_positive')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
