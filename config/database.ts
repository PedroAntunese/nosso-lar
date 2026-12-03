import { mkdirSync } from 'node:fs'
import pg from 'pg'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'

const connection = env.get('DB_CONNECTION', 'sqlite')

const migrations = {
  naturalSort: true,
  paths: ['database/migrations'],
}

/**
 * Postgres (Supabase, Session pooler). A connection string pode vir com `?sslmode=...`;
 * o `pg` deixaria isso passar por cima da opção `ssl` abaixo, então tiramos da URL e
 * decidimos aqui: com `DB_SSL_CA`, o certificado do servidor é verificado; sem ela, o TLS
 * é usado, mas sem verificar a CA (o pooler do Supabase usa uma CA própria).
 * `DB_SSL=false` desliga o TLS, para um Postgres local sem certificado.
 */
function postgresConnection() {
  const raw = env.get('DATABASE_URL')
  if (!raw || !/^postgres(ql)?:\/\//.test(raw)) {
    throw new Error('DB_CONNECTION=pg exige DATABASE_URL (postgres://...), a do Session pooler.')
  }
  const url = new URL(raw)
  url.searchParams.delete('sslmode')
  url.searchParams.delete('ssl')

  const ca = env.get('DB_SSL_CA')?.replaceAll('\\n', '\n').trim()
  return {
    connectionString: url.toString(),
    ssl:
      env.get('DB_SSL') === false
        ? false
        : ca
          ? { ca, rejectUnauthorized: true }
          : { rejectUnauthorized: false },
  }
}

// No Postgres, `date` volta como string `AAAA-MM-DD`, igual ao SQLite, e não como Date com fuso.
if (connection === 'pg') pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value)

// O SQLite não cria a pasta sozinho; sem isto a primeira migration falha.
if (connection === 'sqlite') mkdirSync(app.tmpPath(), { recursive: true })

const dbConfig = defineConfig({
  connection,
  connections: {
    // Cada conexão só é montada quando escolhida: sem DB_CONNECTION=pg, nada de Postgres é lido.
    ...(connection === 'sqlite'
      ? {
          sqlite: {
            client: 'better-sqlite3' as const,
            connection: {
              // Os testes usam outro arquivo (.env.test), isolado do banco de desenvolvimento.
              filename: app.tmpPath(env.get('DB_FILENAME', 'db.sqlite3')),
            },
            useNullAsDefault: true,
            migrations,
          },
        }
      : {}),
    ...(connection === 'pg'
      ? {
          pg: {
            client: 'pg' as const,
            connection: postgresConnection(),
            // O plano grátis do Supabase tem poucas conexões: o pool fica pequeno.
            pool: { min: 0, max: 5 },
            migrations,
          },
        }
      : {}),
  },
})

export default dbConfig
