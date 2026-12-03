/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Arquivo do SQLite, dentro de tmp/ (padrão: db.sqlite3)
  |----------------------------------------------------------
  */
  DB_FILENAME: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Banco: `sqlite` (padrão, dev e testes) ou `pg` (produção, Supabase).
  | Com `pg`: DATABASE_URL é a connection string do Session pooler e
  | DB_SSL_CA (opcional) é o certificado do servidor, com "\n" escapados.
  |----------------------------------------------------------
  */
  DB_CONNECTION: Env.schema.enum.optional(['sqlite', 'pg'] as const),
  DATABASE_URL: Env.schema.string.optional(),
  DB_SSL_CA: Env.schema.string.optional(),
  // `false` desliga o TLS: só para um Postgres local de desenvolvimento, que em geral não o tem.
  DB_SSL: Env.schema.boolean.optional(),

  /*
  |----------------------------------------------------------
  | Onde ficam as fotos: `fs` (padrão, pasta storage/) ou `s3` (Supabase
  | Storage, pela API compatível com S3; bucket privado).
  |----------------------------------------------------------
  */
  DRIVE_DISK: Env.schema.enum.optional(['fs', 's3'] as const),
  S3_ENDPOINT: Env.schema.string.optional({ format: 'url', tld: false, protocol: true }),
  S3_REGION: Env.schema.string.optional(),
  S3_BUCKET: Env.schema.string.optional(),
  S3_ACCESS_KEY_ID: Env.schema.string.optional(),
  S3_SECRET_ACCESS_KEY: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | URL pública do app (ex.: https://nossolar.example), usada no QR do
  | convite. Sem ela, vale a origem da requisição.
  |----------------------------------------------------------
  */
  APP_URL: Env.schema.string.optional({ format: 'url', tld: false, protocol: true }),

  /*
  |----------------------------------------------------------
  | Variables for configuring session package
  |----------------------------------------------------------
  */
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory'] as const),
})
