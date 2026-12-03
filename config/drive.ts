import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, services } from '@adonisjs/drive'

/**
 * Fotos dos itens (D03). Dois lugares, escolhidos por `DRIVE_DISK`:
 * - `fs` (padrão): pasta `storage/uploads` (`uploads-test` nos testes), fora de `public/`.
 * - `s3`: Supabase Storage pela API compatível com S3, em bucket privado (produção no Render,
 *   cujo disco é apagado a cada deploy).
 *
 * Nenhum dos dois é servido direto: `serveFiles` fica desligado e só a rota autenticada
 * `GET /fotos/:id` entrega a imagem.
 */
const disk = env.get('DRIVE_DISK', 'fs')

/** Pasta do disco `fs`. Os testes usam outra, para não misturar com as fotos de verdade. */
export const fsUploadsDir = app.makePath('storage', app.inTest ? 'uploads-test' : 'uploads')

function s3Service() {
  const missing = (
    ['S3_ENDPOINT', 'S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const
  ).filter((name) => !env.get(name))
  if (missing.length > 0) {
    throw new Error(`DRIVE_DISK=s3 exige as variáveis: ${missing.join(', ')}.`)
  }

  return services.s3({
    credentials: {
      accessKeyId: env.get('S3_ACCESS_KEY_ID')!,
      secretAccessKey: env.get('S3_SECRET_ACCESS_KEY')!,
    },
    endpoint: env.get('S3_ENDPOINT')!,
    region: env.get('S3_REGION')!,
    bucket: env.get('S3_BUCKET')!,
    // O Supabase usa o nome do bucket no caminho, não no domínio.
    forcePathStyle: true,
    visibility: 'private',
    // O Supabase Storage não tem ACL por objeto; o bucket privado já cobre.
    supportsACL: false,
    // O SDK novo acrescenta checksums que servidores "compatíveis" nem sempre aceitam.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
}

const driveConfig = defineConfig({
  default: disk,
  services: {
    // Só monta o serviço escolhido: em dev e nos testes nada de S3 é lido.
    ...(disk === 'fs'
      ? {
          fs: services.fs({
            location: fsUploadsDir,
            serveFiles: false,
            visibility: 'private',
          }),
        }
      : {}),
    ...(disk === 's3' ? { s3: s3Service() } : {}),
  },
})

export default driveConfig
