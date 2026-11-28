import { BaseSchema } from '@adonisjs/lucid/schema'

/** Convites por QR Code (D08). O banco guarda só o hash do token, nunca o token. */
export default class extends BaseSchema {
  protected tableName = 'couple_invites'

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
      // SHA-256 do token, em hexadecimal (64 caracteres)
      table.string('token_hash', 64).notNullable().unique()
      table
        .integer('created_by')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')
      table.timestamp('expires_at').notNullable()
      table.timestamp('used_at').nullable()
      table.integer('used_by').unsigned().nullable().references('id').inTable('users')

      table.index(['couple_id'])
      // Convite usado tem sempre quem o usou (e vice-versa)
      table.check(
        '(?? IS NULL AND ?? IS NULL) OR (?? IS NOT NULL AND ?? IS NOT NULL)',
        ['used_at', 'used_by', 'used_at', 'used_by'],
        'couple_invites_used_pair'
      )
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
