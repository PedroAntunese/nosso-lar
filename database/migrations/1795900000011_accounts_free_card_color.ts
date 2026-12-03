import { BaseSchema } from '@adonisjs/lucid/schema'
import { LEGACY_CARD_COLORS } from '#utils/card_color'

/**
 * Cor do cartão livre (`#rrggbb`) no lugar das três opções fixas.
 *
 * O SQLite não altera a restrição CHECK de uma coluna, então a tabela é refeita
 * (procedimento oficial: chaves estrangeiras desligadas, tabela nova, cópia, troca de nome).
 * PRAGMA foreign_keys não funciona dentro de transação: por isso a migração controla a sua.
 *
 * No Postgres (produção) basta trocar a restrição CHECK: ela é derrubada, os valores são
 * convertidos e a nova entra, tudo numa transação (o DDL do Postgres é transacional).
 */
const HEX_CHECK =
  "length(`color`) = 7 and `color` glob '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]'"
const LEGACY_CHECK = "`color` in ('violet','emerald','blue')"

type Db = Parameters<Parameters<BaseSchema['defer']>[0]>[0]

function tableSql(check: string) {
  return `CREATE TABLE \`accounts_new\` (\`id\` integer not null primary key autoincrement, \`couple_id\` integer not null, \`name\` varchar(255) not null, \`institution\` varchar(255) null, \`color\` varchar(255) not null check (${check}), \`opening_balance_cents\` integer not null default '0', \`tracking_since\` varchar(7) not null, \`archived_at\` datetime null, \`created_at\` datetime not null, \`updated_at\` datetime null, foreign key(\`couple_id\`) references \`couples\`(\`id\`) on delete RESTRICT, constraint accounts_opening_balance_not_negative check (\`opening_balance_cents\` >= 0))`
}

export default class extends BaseSchema {
  static disableTransactions = true

  async up() {
    if (this.isPostgres) return this.defer((db) => this.swapPostgresCheck(db, 'up'))

    const toHex = Object.entries(LEGACY_CARD_COLORS)
      .map(([name, hex]) => `when '${name}' then '${hex}'`)
      .join(' ')
    this.defer((db) => this.rebuild(db, tableSql(HEX_CHECK), `case \`color\` ${toHex} end`))
  }

  async down() {
    if (this.isPostgres) return this.defer((db) => this.swapPostgresCheck(db, 'down'))

    // Volta para o nome antigo mais próximo; cores fora dos atalhos viram violeta.
    const toName = Object.entries(LEGACY_CARD_COLORS)
      .map(([name, hex]) => `when '${hex}' then '${name}'`)
      .join(' ')
    this.defer((db) =>
      this.rebuild(db, tableSql(LEGACY_CHECK), `case \`color\` ${toName} else 'violet' end`)
    )
  }

  private get isPostgres() {
    return this.db.dialect.name === 'postgres'
  }

  private async swapPostgresCheck(db: Db, direction: 'up' | 'down') {
    const caseOf = (pairs: [string, string][], otherwise: string) =>
      `case "color" ${pairs.map(([from, to]) => `when '${from}' then '${to}'`).join(' ')} else ${otherwise} end`
    const entries = Object.entries(LEGACY_CARD_COLORS)

    await db.transaction(async (trx) => {
      // A restrição do `checkIn` da migração 3 tem nome gerado pelo banco: busca pela coluna.
      const found = await trx.rawQuery(
        `select c.conname from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
         where c.conrelid = 'accounts'::regclass and c.contype = 'c' and a.attname = 'color'`
      )
      for (const row of found.rows as { conname: string }[]) {
        await trx.rawQuery('alter table "accounts" drop constraint ??', [row.conname])
      }

      if (direction === 'up') {
        await trx.rawQuery(
          `update "accounts" set "color" = ${caseOf(
            entries.map(([name, hex]) => [name, hex]),
            '"color"'
          )}`
        )
        await trx.rawQuery(
          `alter table "accounts" add constraint "accounts_color_check" check ("color" ~ '^#[0-9a-f]{6}$')`
        )
      } else {
        // Volta para o nome antigo mais próximo; cores fora dos atalhos viram violeta.
        await trx.rawQuery(
          `update "accounts" set "color" = ${caseOf(
            entries.map(([name, hex]) => [hex, name]),
            "'violet'"
          )}`
        )
        await trx.rawQuery(
          `alter table "accounts" add constraint "accounts_color_check" check ("color" in ('violet', 'emerald', 'blue'))`
        )
      }
    })
  }

  private async rebuild(db: Db, createSql: string, colorExpr: string) {
    const columns =
      '`id`, `couple_id`, `name`, `institution`, `color`, `opening_balance_cents`, `tracking_since`, `archived_at`, `created_at`, `updated_at`'
    const select = columns.replace('`color`', `${colorExpr} as \`color\``)

    await db.rawQuery('PRAGMA foreign_keys = OFF')
    try {
      await db.transaction(async (trx) => {
        await trx.rawQuery(createSql)
        await trx.rawQuery(
          `INSERT INTO \`accounts_new\` (${columns}) SELECT ${select} FROM \`accounts\``
        )
        await trx.rawQuery('DROP TABLE `accounts`')
        await trx.rawQuery('ALTER TABLE `accounts_new` RENAME TO `accounts`')
        await trx.rawQuery('CREATE INDEX `accounts_couple_id_index` on `accounts` (`couple_id`)')
        const broken = await trx.rawQuery('PRAGMA foreign_key_check')
        if (broken.length > 0) throw new Error('Chave estrangeira quebrada ao refazer accounts')
      })
    } finally {
      await db.rawQuery('PRAGMA foreign_keys = ON')
    }
  }
}
