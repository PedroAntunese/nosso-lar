import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import drive from '@adonisjs/drive/services/main'
import logger from '@adonisjs/core/services/logger'
import sharp from 'sharp'
import { fsUploadsDir } from '#config/drive'

/** Regras de D29. */
export const MAX_PHOTOS_PER_ITEM = 3
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const MAX_PHOTO_SIDE = 1600
export const PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const

const FORMATS = {
  jpeg: { ext: 'jpg', contentType: 'image/jpeg' },
  png: { ext: 'png', contentType: 'image/png' },
  webp: { ext: 'webp', contentType: 'image/webp' },
} as const

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export class InvalidPhotoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPhotoError'
  }
}

/**
 * Pasta das fotos no disco `fs` (dev e testes), fora de `public/` (D03): só a rota
 * autenticada serve os arquivos. Com `DRIVE_DISK=s3` as fotos não ficam em disco.
 */
export function uploadsDir(): string {
  return fsUploadsDir
}

/** Caminho no disco `fs` de uma foto guardada. `name` sempre vem do banco, nunca do usuário. */
export function photoFilePath(name: string): string {
  return join(uploadsDir(), name)
}

export function photoContentType(name: string): string {
  const ext = name.split('.').pop() ?? ''
  return CONTENT_TYPE_BY_EXT[ext] ?? 'application/octet-stream'
}

/**
 * Valida pelo conteúdo (não pela extensão que o navegador informa), corrige a
 * orientação, reduz para no máximo 1600 px no lado maior e grava com nome
 * aleatório. Devolve o nome do arquivo.
 */
export async function storePhoto(sourcePath: string): Promise<string> {
  const input = await readFile(sourcePath)

  let format: keyof typeof FORMATS
  try {
    const metadata = await sharp(input).metadata()
    if (!metadata.format || !(metadata.format in FORMATS)) {
      throw new InvalidPhotoError('Envie uma foto em JPG, PNG ou WebP.')
    }
    format = metadata.format as keyof typeof FORMATS
  } catch (error) {
    if (error instanceof InvalidPhotoError) throw error
    throw new InvalidPhotoError('Não foi possível ler essa imagem. Envie JPG, PNG ou WebP.')
  }

  let output: Buffer
  try {
    const pipeline = sharp(input).rotate().resize({
      width: MAX_PHOTO_SIDE,
      height: MAX_PHOTO_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    })
    output = await (
      format === 'jpeg'
        ? pipeline.jpeg({ quality: 85 })
        : format === 'png'
          ? pipeline.png()
          : pipeline.webp({ quality: 85 })
    ).toBuffer()
  } catch {
    throw new InvalidPhotoError('Não foi possível processar essa imagem.')
  }

  const name = `${randomUUID()}.${FORMATS[format].ext}`
  await drive.use().put(name, output, { contentType: FORMATS[format].contentType })
  return name
}

/** Causas de "não existe" nos dois discos: ENOENT (fs) e NoSuchKey / 404 (S3). */
function isMissing(error: unknown): boolean {
  const cause = (error as { cause?: Record<string, any> } | null)?.cause
  return (
    cause?.code === 'ENOENT' ||
    cause?.name === 'NoSuchKey' ||
    cause?.name === 'NotFound' ||
    cause?.$metadata?.httpStatusCode === 404
  )
}

/** Lê uma foto guardada. `null` se o arquivo não existe; outros erros (disco fora do ar) sobem. */
export async function readPhoto(name: string): Promise<Buffer | null> {
  try {
    return Buffer.from(await drive.use().getBytes(name))
  } catch (error) {
    if (isMissing(error)) return null
    throw error
  }
}

/**
 * Apaga arquivos de foto. Arquivo que já não existe não é erro; falha do disco também
 * não derruba a exclusão (as linhas do banco já saíram): fica no log.
 */
export async function removePhotoFiles(names: readonly string[]): Promise<void> {
  const disk = drive.use()
  await Promise.all(
    names.map(async (name) => {
      try {
        await disk.delete(name)
      } catch (error) {
        logger.error({ err: error, photo: name }, 'Não foi possível apagar o arquivo da foto')
      }
    })
  )
}
