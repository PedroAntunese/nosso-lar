import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'rooms'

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
      table.integer('position').notNullable().defaultTo(0)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['couple_id', 'position'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
