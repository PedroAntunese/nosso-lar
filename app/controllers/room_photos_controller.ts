import { access } from 'node:fs/promises'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import RoomItemPhoto from '#models/room_item_photo'
import {
  InvalidPhotoError,
  MAX_PHOTOS_PER_ITEM,
  PHOTO_EXTENSIONS,
  photoContentType,
  photoFilePath,
  removePhotoFiles,
  storePhoto,
} from '#services/photo_storage'
import { findItem, findPhoto } from '#services/room_access'
import { currentCoupleId } from '#utils/couple'

/**
 * Fotos dos itens (D03, D29). Ficam fora de `public/`: o navegador só as
 * alcança por `GET /fotos/:id`, que confere se o item é do casal.
 */
export default class RoomPhotosController {
  async store(ctx: HttpContext) {
    const { request, response, session } = ctx
    const item = await findItem(currentCoupleId(ctx), Number(ctx.params.id))

    const fail = (message: string) => {
      session.flashErrors({ photo: message })
      return response.redirect().back()
    }

    const existing = await db
      .from('room_item_photos')
      .where('room_item_id', item.id)
      .count('* as total')
      .first()
    if (Number(existing?.total ?? 0) >= MAX_PHOTOS_PER_ITEM) {
      return fail(`Cada item aceita no máximo ${MAX_PHOTOS_PER_ITEM} fotos.`)
    }

    const file = request.file('photo', { size: '5mb', extnames: [...PHOTO_EXTENSIONS] })
    if (!file) return fail('Escolha uma foto para enviar.')
    if (!file.isValid) {
      const type = file.errors[0]?.type
      return fail(
        type === 'size' ? 'A foto deve ter no máximo 5 MB.' : 'Envie uma foto em JPG, PNG ou WebP.'
      )
    }
    if (!file.tmpPath) return fail('Não foi possível receber a foto. Tente de novo.')

    let name: string
    try {
      name = await storePhoto(file.tmpPath)
    } catch (error) {
      if (error instanceof InvalidPhotoError) return fail(error.message)
      throw error
    }

    const last = await db
      .from('room_item_photos')
      .where('room_item_id', item.id)
      .max('position as max')
      .first()
    const position = last?.max === null || last?.max === undefined ? 0 : Number(last.max) + 1

    try {
      await RoomItemPhoto.create({ roomItemId: item.id, path: name, position })
    } catch (error) {
      await removePhotoFiles([name])
      throw error
    }
    return response.redirect().back()
  }

  async show(ctx: HttpContext) {
    const photo = await findPhoto(currentCoupleId(ctx), Number(ctx.params.id))
    const filePath = photoFilePath(photo.path)

    try {
      await access(filePath)
    } catch {
      return ctx.response.notFound({ message: 'Foto não encontrada.' })
    }

    ctx.response.header('Content-Type', photoContentType(photo.path))
    ctx.response.header('Cache-Control', 'private, max-age=86400')
    return ctx.response.download(filePath, true)
  }

  async destroy(ctx: HttpContext) {
    const photo = await findPhoto(currentCoupleId(ctx), Number(ctx.params.id))
    const name = photo.path
    await photo.delete()
    await removePhotoFiles([name])
    return ctx.response.redirect().back()
  }
}
