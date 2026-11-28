import { DateTime } from 'luxon'
import factory from '@adonisjs/lucid/factories'
import Account from '#models/account'
import { CoupleFactory } from '#database/factories/couple_factory'
import { EntryFactory } from '#database/factories/entry_factory'

let sequence = 0

/**
 * A conta precisa de um casal: ou cria um junto, ou usa um existente.
 *
 *   AccountFactory.with('couple').create()
 *   AccountFactory.merge({ coupleId: user.coupleId }).create()
 */
export const AccountFactory = factory
  .define(Account, async () => {
    sequence += 1
    return {
      name: `Conta ${sequence}`,
      institution: null,
      color: 'violet' as const,
      openingBalanceCents: 0,
      trackingSince: '2026-01',
      archivedAt: null as DateTime | null,
    }
  })
  .relation('couple', () => CoupleFactory)
  .relation('entries', () => EntryFactory)
  .build()
