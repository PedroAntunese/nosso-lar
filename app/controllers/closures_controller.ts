import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import { monthsToReopen } from '#services/closure_flow'
import { CLOSURE_TOLERANCE_CENTS } from '#services/closure_reconciliation'
import { closedMonthsOf, findAccountOrFail } from '#utils/account_queries'
import {
  closuresOfAccount,
  prepareClosure,
  reconcileReady,
  saveClosure,
  toleranceMessage,
} from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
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
 * servidor, nunca aceitos da tela. O fechamento de várias contas de uma vez fica em
 * `batch_closures_controller.ts`; os dois usam `prepareClosure` e `saveClosure`.
 */
export default class ClosuresController {
  /** Tela de fechamento: totais do mês e campo "saldo no banco". */
  async show({ params, inertia, auth }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const month: YearMonth = params.month

    const [closures, entries] = await Promise.all([
      closuresOfAccount(account.id),
      Entry.query().where('account_id', account.id).select('occurred_on'),
    ])

    const base = {
      account: {
        id: account.id,
        name: account.name,
        institution: account.institution,
        color: account.color,
      },
      month,
      toleranceCents: CLOSURE_TOLERANCE_CENTS,
      entryCount: entries.filter((entry) => monthOfDate(entry.occurredOn.toISODate()!) === month)
        .length,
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

    const ready = await prepareClosure(account, month, today())
    if (!ready.allowed) {
      return inertia.render('fechamento', {
        ...base,
        status: 'blocked' as const,
        blockMessage: ready.message,
        summary: null,
        closure: null,
      })
    }

    return inertia.render('fechamento', {
      ...base,
      status: 'ready' as const,
      blockMessage: null,
      summary: ready.summary,
      closure: null,
    })
  }

  /** Fecha o mês: recalcula tudo e só grava se a diferença couber na tolerância. */
  async store({ params, request, response, auth, session }: HttpContext) {
    const account = await findAccountOrFail(currentCoupleId({ auth }), params.id)
    const month: YearMonth = params.month
    const data = await request.validateUsing(closeMonthValidator)

    const ready = await prepareClosure(account, month, today())
    if (!ready.allowed) {
      session.flashErrors({ form: ready.message })
      return response.redirect().back()
    }

    const result = reconcileReady(ready, data.reportedBalance)
    if (!result.canClose) {
      session.flashErrors({ reportedBalance: toleranceMessage(result) })
      return response.redirect().back()
    }

    await saveClosure(ready, result, auth.getUserOrFail().id)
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
