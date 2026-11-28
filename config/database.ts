import { mkdirSync } from 'node:fs'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'

// O SQLite não cria a pasta sozinho; sem isto a primeira migration falha.
mkdirSync(app.tmpPath(), { recursive: true })

const dbConfig = defineConfig({
  connection: 'sqlite',
  connections: {
    sqlite: {
      client: 'better-sqlite3',
      connection: {
        // Os testes usam outro arquivo (.env.test), isolado do banco de desenvolvimento.
        filename: app.tmpPath(env.get('DB_FILENAME', 'db.sqlite3')),
      },
      useNullAsDefault: true,
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
    },
  },
})

export default dbConfig
