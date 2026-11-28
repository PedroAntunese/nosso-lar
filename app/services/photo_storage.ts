import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import sharp from 'sharp'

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
 * Pasta das fotos, fora de `public/` (D03): só a rota autenticada serve os
 * arquivos. Os testes usam outra pasta para não misturar com as de verdade.
 */
export function uploadsDir(): string {
  return app.makePath('storage', app.inTest ? 'uploads-test' : 'uploads')
}

/** Caminho no disco de uma foto guardada. `name` sempre vem do banco, nunca do usuário. */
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

  await mkdir(uploadsDir(), { recursive: true })
  const name = `${randomUUID()}.${FORMATS[format].ext}`
  await writeFile(photoFilePath(name), output)
  return name
}

/** Apaga arquivos de foto. Arquivo que já não existe não é erro. */
export async function removePhotoFiles(names: readonly string[]): Promise<void> {
  await Promise.all(
    names.map((name) => rm(photoFilePath(name), { force: true, maxRetries: 3, retryDelay: 50 }))
  )
}
