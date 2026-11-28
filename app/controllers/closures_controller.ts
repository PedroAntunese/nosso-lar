import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import { checkCloseMonth, monthsToReopen, openingBalanceFor } from '#services/closure_flow'
import { CLOSURE_TOLERANCE_CENTS, reconcileClosure } from '#services/closure_reconciliation'
import { closedMonthsOf, findAccountOrFail } from '#utils/account_queries'
import { activeClosuresOf, closuresOfAccount } from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
import { formatBRL } from '#utils/money'
import { monthOfDate, type YearMonth } from '#utils/year_month'
import { closeMonthValidator } from '#validators/closure'

/** Hoje (`YYYY-MM-DD`) no fuso do servidor. */
function today(): string {
  return DateTime.now().toISODate()!
}

/** `2026-11` -> `11/2026` */
function monthText(month: YearMonth): string {
  return `${month.slice(5, 7)}/${month.slice(0, 4)}`
}

/**
 * Fechamento mensal (módulo 4): fechar um mês de uma conta e reabri-lo.
 * Tudo filtrado pelo casal do usuário; os totais são sempre recalculados no
 * servidor, nunca aceitos da tela.
 */
export default class ClosuresController {
  /** Tela de fechamento: totais do mês e campo "saldo no banco". */
  async show({ params, inertia, auth }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const month: YearMonth = params.month

    const [closures, entries] = await Promise.all([
      closuresOfAccount(account.id),
      Entry.query().where('account_id', account.id).select('type', 'amount_cents', 'occurred_on'),
    ])
    const active = activeClosuresOf(closures)
    const closedMonths = active.map((closure) => closure.month)
    const monthEntries = entries.filter(
      (entry) => monthOfDate(entry.occurredOn.toISODate()!) === month
    )

    const accountProps = {
      id: account.id,
      name: account.name,
      institution: account.institution,
      color: account.color,
    }
    const base = {
      account: accountProps,
      month,
      toleranceCents: CLOSURE_TOLERANCE_CENTS,
      entryCount: monthEntries.length,
    }

    // Mês já fechado: mostra o que ficou gravado, sem calcular de novo.
    const stored = closures.find((closure) => closure.month === month && !closure.reopenedAt)
    if (stored) {
      return inertia.render('fechamento', {
        ...base,
        status: 'closed' as const,
        blockMessage: null,
        summary: {
          openingBalanceCents: stored.openingBalanceCents,
          depositsCents: stored.depositsCents,
          yieldsCents: stored.yieldsCents,
          withdrawalsCents: stored.withdrawalsCents,
          expectedBalanceCents: stored.expectedBalanceCents,
        },
        closure: {
          reportedBalanceCents: stored.reportedBalanceCents,
          differenceCents: stored.differenceCents,
          closedAt: stored.closedAt.toISO()!,
          closedBy: stored.closer.fullName ?? stored.closer.email,
        },
      })
    }

    const check = checkCloseMonth({
      month,
      today: today(),
      account: { trackingSince: account.trackingSince, archived: account.archivedAt !== null },
      closedMonths,
    })
    const openingBalanceCents = check.allowed
      ? openingBalanceFor({
          month,
          trackingSince: account.trackingSince,
          accountOpeningBalanceCents: account.openingBalanceCents,
          closures: active,
        })
      : null

    if (!check.allowed || openingBalanceCents === null) {
      return inertia.render('fechamento', {
        ...base,
        status: 'blocked' as const,
        blockMessage: check.allowed ? 'Este mês ainda não pode ser fechado.' : check.message,
        summary: null,
        closure: null,
      })
    }

    // O saldo informado só entra na diferença; aqui interessam os totais do mês.
    const totals = reconcileClosure({
      openingBalanceCents,
      entries: monthEntries,
      reportedBalanceCents: openingBalanceCents,
    })
    return inertia.render('fechamento', {
      ...base,
      status: 'ready' as const,
      blockMessage: null,
      summary: {
        openingBalanceCents,
        depositsCents: totals.depositsCents,
        yieldsCents: totals.yieldsCents,
        withdrawalsCents: totals.withdrawalsCents,
        expectedBalanceCents: totals.expectedBalanceCents,
      },
      closure: null,
    })
  }

  /** Fecha o mês: recalcula tudo com `reconcileClosure` e só grava se a diferença couber na tolerância. */
  async store({ params, request, response, auth, session }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const month: YearMonth = params.month
    const data = await request.validateUsing(closeMonthValidator)

    const [closures, entries] = await Promise.all([
      closuresOfAccount(account.id),
      Entry.query().where('account_id', account.id).select('type', 'amount_cents', 'occurred_on'),
    ])
    const active = activeClosuresOf(closures)

    const check = checkCloseMonth({
      month,
      today: today(),
      account: { trackingSince: account.trackingSince, archived: account.archivedAt !== null },
      closedMonths: active.map((closure) => closure.month),
    })
    if (!check.allowed) {
      session.flashErrors({ form: check.message })
      return response.redirect().back()
    }

    const openingBalanceCents = openingBalanceFor({
      month,
      trackingSince: account.trackingSince,
      accountOpeningBalanceCents: account.openingBalanceCents,
      closures: active,
    })
    if (openingBalanceCents === null) {
      session.flashErrors({ form: `Feche o mês anterior a ${monthText(month)} antes.` })
      return response.redirect().back()
    }

    const result = reconcileClosure({
      openingBalanceCents,
      entries: entries.filter((entry) => monthOfDate(entry.occurredOn.toISODate()!) === month),
      reportedBalanceCents: data.reportedBalance,
    })
    if (!result.canClose) {
      session.flashErrors({
        reportedBalance: `A diferença de ${formatBRL(Math.abs(result.differenceCents))} passa de ${formatBRL(CLOSURE_TOLERANCE_CENTS)}. Confira os lançamentos do mês e o saldo do banco.`,
      })
      return response.redirect().back()
    }

    const values = {
      openingBalanceCents: result.openingBalanceCents,
      depositsCents: result.depositsCents,
      yieldsCents: result.yieldsCents,
      withdrawalsCents: result.withdrawalsCents,
      expectedBalanceCents: result.expectedBalanceCents,
      reportedBalanceCents: result.reportedBalanceCents,
      differenceCents: result.differenceCents,
      closedAt: DateTime.now(),
      closedBy: auth.getUserOrFail().id,
      // P12: fechar de novo um mês reaberto limpa a reabertura.
      reopenedAt: null,
      reopenedBy: null,
    }
    const reopened = closures.find((closure) => closure.month === month)
    if (reopened) {
      reopened.merge(values)
      await reopened.save()
    } else {
      await MonthlyClosure.create({ accountId: account.id, month, ...values })
    }

    return response.redirect(`/contas/${account.id}`)
  }

  /** Reabre o mês e, em cascata, os meses seguintes fechados (P01). */
  async reopen({ params, response, auth, session }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const month: YearMonth = params.month

    if (account.archivedAt) {
      session.flashErrors({
        form: 'Esta conta está arquivada. Desarquive a conta para reabrir meses.',
      })
      return response.redirect().back()
    }

    const toReopen = monthsToReopen(month, await closedMonthsOf(account.id))
    if (toReopen.length === 0) {
      session.flashErrors({ form: `O mês ${monthText(month)} não está fechado.` })
      return response.redirect().back()
    }

    const reopenedAt = DateTime.now()
    const reopenedBy = auth.getUserOrFail().id
    await db.transaction(async (trx) => {
      const rows = await MonthlyClosure.query({ client: trx })
        .where('account_id', account.id)
        .whereIn('month', toReopen)
        .whereNull('reopened_at')
      for (const row of rows) {
        row.merge({ reopenedAt, reopenedBy })
        await row.save()
      }
    })

    return response.redirect(`/contas/${account.id}`)
  }
}
