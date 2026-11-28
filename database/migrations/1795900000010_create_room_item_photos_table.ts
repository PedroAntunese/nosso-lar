import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'room_item_photos'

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
      // Nome do arquivo dentro de storage/uploads (D03), nunca um caminho vindo do usuário.
      table.string('path').notNullable()
      table.integer('position').notNullable().defaultTo(0)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['room_item_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
