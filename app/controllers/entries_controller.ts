import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import type Account from '#models/account'
import Entry from '#models/entry'
import { checkEntryOperation, type EntryDraft } from '#services/entry_rules'
import { closedMonthsOf, findAccountOrFail, findEntryOrFail } from '#utils/account_queries'
import { currentCoupleId } from '#utils/couple'
import { createEntryValidator, updateEntryValidator } from '#validators/entry'

/** Campo da tela que mostra cada motivo de bloqueio. */
const BLOCK_FIELD = {
  account_archived: 'form',
  month_closed: 'occurredOn',
  before_tracking: 'occurredOn',
  negative_balance: 'amount',
} as const

function draftOf(entry: Entry): EntryDraft {
  return {
    type: entry.type,
    amountCents: entry.amountCents,
    occurredOn: entry.occurredOn.toISODate()!,
  }
}

/**
 * Aplica D14, D21, D23 e D25. Se bloqueado, guarda a mensagem para a tela e
 * devolve `false`.
 */
async function isAllowed(
  { session }: HttpContext,
  account: Account,
  change: { add?: EntryDraft; remove?: EntryDraft }
): Promise<boolean> {
  const [entries, closedMonths] = await Promise.all([
    Entry.query().where('account_id', account.id).select('type', 'amount_cents'),
    closedMonthsOf(account.id),
  ])

  const result = checkEntryOperation({
    account: {
      openingBalanceCents: account.openingBalanceCents,
      trackingSince: account.trackingSince,
      archived: account.archivedAt !== null,
    },
    entries,
    closedMonths,
    ...change,
  })
  if (result.allowed) return true

  session.flashErrors({ [BLOCK_FIELD[result.reason]]: result.message })
  return false
}

/** Lançamentos: criar, editar e excluir, sempre pelas regras de `entry_rules`. */
export default class EntriesController {
  async store(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const data = await request.validateUsing(createEntryValidator)
    const account = await findAccountOrFail(currentCoupleId({ auth }), data.accountId)

    const add: EntryDraft = {
      type: data.type,
      amountCents: data.amount,
      occurredOn: data.occurredOn,
    }
    if (!(await isAllowed(ctx, account, { add }))) return response.redirect().back()

    await Entry.create({
      accountId: account.id,
      type: add.type,
      amountCents: add.amountCents,
      occurredOn: DateTime.fromISO(add.occurredOn),
      note: data.note ?? null,
      createdBy: auth.getUserOrFail().id,
    })
    return response.redirect().back()
  }

  async update(ctx: HttpContext) {
    const { params, request, response, auth } = ctx
    const entry = await findEntryOrFail(currentCoupleId({ auth }), params.id)
    const data = await request.validateUsing(updateEntryValidator)
    const account = await entry.related('account').query().firstOrFail()

    const add: EntryDraft = {
      type: data.type,
      amountCents: data.amount,
      occurredOn: data.occurredOn,
    }
    if (!(await isAllowed(ctx, account, { remove: draftOf(entry), add }))) {
      return response.redirect().back()
    }

    entry.merge({
      type: add.type,
      amountCents: add.amountCents,
      occurredOn: DateTime.fromISO(add.occurredOn),
      note: data.note ?? null,
    })
    await entry.save()
    return response.redirect().back()
  }

  async destroy(ctx: HttpContext) {
    const { params, response, auth } = ctx
    const entry = await findEntryOrFail(currentCoupleId({ auth }), params.id)
    const account = await entry.related('account').query().firstOrFail()

    if (!(await isAllowed(ctx, account, { remove: draftOf(entry) }))) {
      return response.redirect().back()
    }

    await entry.delete()
    return response.redirect().back()
  }
}
