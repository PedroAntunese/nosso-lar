import { DateTime } from 'luxon'
import factory from '@adonisjs/lucid/factories'
import Entry from '#models/entry'

/**
 * Exige `createdBy` (id de um usuário); `accountId` vem da conta quando
 * criado por `AccountFactory.with('entries', ...)`.
 *
 *   EntryFactory.merge({ accountId: account.id, createdBy: user.id }).create()
 */
export const EntryFactory = factory
  .define(Entry, async () => ({
    type: 'deposit' as const,
    amountCents: 100_00,
    occurredOn: DateTime.fromISO('2026-01-15'),
    note: null,
  }))
  .build()
