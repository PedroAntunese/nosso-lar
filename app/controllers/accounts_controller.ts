import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import Account, { ACCOUNT_COLORS } from '#models/account'
import Entry from '#models/entry'
import { checkAccountUpdate, checkArchive } from '#services/account_rules'
import { buildStatement } from '#services/account_statement'
import { monthsToReopen } from '#services/closure_flow'
import { sumCents } from '#utils/money'
import {
  accountBalance,
  closedMonthsOf,
  coupleAccounts,
  findAccountOrFail,
  toAccountCards,
  toEntryRow,
} from '#utils/account_queries'
import { activeClosuresOf, closuresOfAccount, pendingMonthOf } from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
import { currentMonth, monthOfDate } from '#utils/year_month'
import { accountValidator } from '#validators/account'

/** Hoje (`YYYY-MM-DD`) no fuso do servidor. */
function today(): string {
  return DateTime.now().toISODate()!
}

/** Contas e lançamentos por conta (módulos 02 e 03). Tudo filtrado pelo casal do usuário. */
export default class AccountsController {
  async index({ inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const [active, archived] = await Promise.all([
      coupleAccounts(coupleId, { archived: false }),
      coupleAccounts(coupleId, { archived: true }),
    ])
    const [accounts, archivedAccounts] = await Promise.all([
      toAccountCards(active),
      toAccountCards(archived),
    ])

    return inertia.render('contas', {
      totalCents: sumCents(accounts.map((account) => account.balanceCents)),
      accounts,
      archivedAccounts,
    })
  }

  async create({ inertia }: HttpContext) {
    return inertia.render('conta_form', {
      account: null,
      defaultTrackingSince: currentMonth(today()),
      openingLocked: false,
      colors: ACCOUNT_COLORS,
    })
  }

  async store({ request, response, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const data = await request.validateUsing(accountValidator)

    const account = await Account.create({
      coupleId,
      name: data.name,
      institution: data.institution ?? null,
      color: data.color,
      openingBalanceCents: data.openingBalance ?? 0,
      trackingSince: data.trackingSince ?? currentMonth(today()),
    })

    return response.redirect(`/contas/${account.id}`)
  }

  async show({ params, inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const userId = auth.getUserOrFail().id
    const account = await findAccountOrFail(coupleId, params.id)

    const [entries, closures, cards, sheetAccounts] = await Promise.all([
      Entry.query()
        .where('account_id', account.id)
        .orderBy('occurred_on', 'desc')
        .orderBy('id', 'desc'),
      closuresOfAccount(account.id),
      toAccountCards([account]),
      coupleAccounts(coupleId, { archived: false }),
    ])
    const closedMonths = activeClosuresOf(closures).map((closure) => closure.month)

    const months = buildStatement({
      entries: entries.map((entry) => toEntryRow(entry, account.name, userId)),
      closedMonths,
      currentMonth: currentMonth(today()),
    })

    return inertia.render('conta_detalhe', {
      account: {
        ...cards[0],
        archived: account.archivedAt !== null,
        trackingSince: account.trackingSince,
        openingBalanceCents: account.openingBalanceCents,
      },
      months,
      pendingMonth: pendingMonthOf(account, closedMonths, today()),
      // Meses que uma reabertura leva junto, por mês fechado (P01).
      reopenPlans: Object.fromEntries(
        closedMonths.map((month) => [month, monthsToReopen(month, closedMonths)])
      ),
      closures: closures.map((closure) => ({
        month: closure.month,
        active: closure.reopenedAt === null,
        reportedBalanceCents: closure.reportedBalanceCents,
        closedAt: closure.closedAt.toISO()!,
        closedBy: closure.closer.fullName ?? closure.closer.email,
        reopenedAt: closure.reopenedAt?.toISO() ?? null,
        reopenedBy: closure.reopener ? (closure.reopener.fullName ?? closure.reopener.email) : null,
      })),
      sheetAccounts: sheetAccounts.map(({ id, name }) => ({ id, name })),
    })
  }

  async edit({ params, inertia, auth }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const closedMonths = await closedMonthsOf(account.id)

    return inertia.render('conta_form', {
      account: {
        id: account.id,
        name: account.name,
        institution: account.institution,
        color: account.color,
        openingBalanceCents: account.openingBalanceCents,
        trackingSince: account.trackingSince,
        archived: account.archivedAt !== null,
      },
      defaultTrackingSince: account.trackingSince,
      openingLocked: closedMonths.length > 0,
      colors: ACCOUNT_COLORS,
    })
  }

  async update({ params, request, response, auth, session }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const data = await request.validateUsing(accountValidator)

    const [entries, closedMonths] = await Promise.all([
      Entry.query().where('account_id', account.id).select('type', 'amount_cents', 'occurred_on'),
      closedMonthsOf(account.id),
    ])
    const entryMonths = entries.map((entry) => monthOfDate(entry.occurredOn.toISODate()!)).sort()

    const next = {
      openingBalanceCents: data.openingBalance ?? account.openingBalanceCents,
      trackingSince: data.trackingSince ?? account.trackingSince,
    }
    const result = checkAccountUpdate({
      archived: account.archivedAt !== null,
      current: {
        openingBalanceCents: account.openingBalanceCents,
        trackingSince: account.trackingSince,
      },
      next,
      entries,
      earliestEntryMonth: entryMonths[0] ?? null,
      hasClosedMonth: closedMonths.length > 0,
    })
    if (!result.allowed) {
      session.flashErrors({ form: result.message })
      return response.redirect().back()
    }

    account.merge({
      name: data.name,
      institution: data.institution ?? null,
      color: data.color,
      ...next,
    })
    await account.save()

    return response.redirect(`/contas/${account.id}`)
  }

  /** D25: arquivar só com saldo zero. */
  async archive({ params, response, auth, session }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const result = checkArchive({
      archived: account.archivedAt !== null,
      balanceCents: await accountBalance(account),
    })
    if (!result.allowed) {
      session.flashErrors({ form: result.message })
      return response.redirect().back()
    }

    account.archivedAt = DateTime.now()
    await account.save()
    return response.redirect('/contas')
  }

  async unarchive({ params, response, auth }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    account.archivedAt = null
    await account.save()
    return response.redirect(`/contas/${account.id}`)
  }
}
