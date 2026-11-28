import factory from '@adonisjs/lucid/factories'
import User from '#models/user'
import { CoupleFactory } from '#database/factories/couple_factory'

/** Senha de todos os usuários criados pela factory. */
export const FACTORY_PASSWORD = 'senha-de-teste-123'

let sequence = 0

/**
 * O usuário precisa de um casal: ou cria um junto, ou entra num existente.
 *
 *   UserFactory.with('couple').create()       // casal novo
 *   UserFactory.merge({ coupleId }).create()  // entra num casal existente
 *
 * (Não crie o casal num hook `before('create')`: o SQLite trava.)
 */
export const UserFactory = factory
  .define(User, async () => {
    sequence += 1
    return {
      fullName: `Pessoa ${sequence}`,
      email: `pessoa${sequence}@nossolar.test`,
      password: FACTORY_PASSWORD,
    }
  })
  .relation('couple', () => CoupleFactory)
  .build()
