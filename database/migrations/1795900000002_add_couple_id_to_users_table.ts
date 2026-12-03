import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Todo usuário pertence a um casal (D07). O SQLite não deixa acrescentar uma
 * coluna obrigatória com chave estrangeira a uma tabela existente, então a
 * tabela é refeita. Se já houver usuários (só em bancos de desenvolvimento),
 * cada um ganha um casal próprio.
 */
export default class extends BaseSchema {
  protected tableName = 'users'
  protected tempName = 'users_rebuild'

  async up() {
    this.schema.createTable(this.tempName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('couple_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('couples')
        .onDelete('RESTRICT')
      table.string('full_name').nullable()
      table.string('email', 254).notNullable()
      table.string('password').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.defer(async (db) => {
      const users = await db.from(this.tableName).select('*')
      for (const user of users) {
        const [couple] = await db
          .table('couples')
          .insert({ created_at: user.created_at })
          .returning('id')
        const coupleId = typeof couple === 'object' ? couple.id : couple
        await db.table(this.tempName).insert({ ...user, couple_id: coupleId })
      }
      await this.syncSequence(db)
    })

    this.schema.dropTable(this.tableName)
    this.schema.renameTable(this.tempName, this.tableName)
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['email'])
    })
  }

  async down() {
    this.schema.createTable(this.tempName, (table) => {
      table.increments('id').notNullable()
      table.string('full_name').nullable()
      table.string('email', 254).notNullable()
      table.string('password').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.defer(async (db) => {
      const users = await db.from(this.tableName).select('*')
      for (const user of users) {
        delete user.couple_id
        await db.table(this.tempName).insert(user)
      }
      await this.syncSequence(db)
    })

    this.schema.dropTable(this.tableName)
    this.schema.renameTable(this.tempName, this.tableName)
    this.schema.alterTable(this.tableName, (table) => {
      table.unique(['email'])
    })
  }

  /**
   * Postgres: inserir com `id` explícito não avança a sequência; sem isto o próximo
   * cadastro tentaria um id já usado. (No SQLite o autoincremento já acompanha.)
   */
  private async syncSequence(db: Parameters<Parameters<BaseSchema['defer']>[0]>[0]) {
    if (db.dialect.name !== 'postgres') return
    await db.rawQuery(
      `select setval(pg_get_serial_sequence(?, 'id'), coalesce(max(id), 1), count(*) > 0) from ??`,
      [this.tempName, this.tempName]
    )
  }
}
