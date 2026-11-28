import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import { CLOSURE_TOLERANCE_CENTS } from '#services/closure_reconciliation'
import { closedMonthsByAccount, coupleAccounts, findAccountOrFail } from '#utils/account_queries'
import {
  pendingMonthOf,
  prepareClosure,
  reconcileReady,
  saveClosure,
  toleranceMessage,
  type ReadyClosure,
} from '#utils/closure_queries'
import { currentCoupleId } from '#utils/couple'
import { batchCloseValidator } from '#validators/closure'

/** Hoje (`YYYY-MM-DD`) no fuso do servidor. */
function today(): string {
  return DateTime.now().toISODate()!
}

/** `?contas=1,2,3` -> ids; ausente ou vazio -> `null` (todas as contas pendentes). */
function wantedIds(raw: unknown): Set<number> | null {
  // O parser de query string pode já entregar `1,2,3` como lista.
  const parts = (Array.isArray(raw) ? raw : [raw])
    .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
    .filter((part) => part.trim() !== '')
  if (parts.length === 0) return null
  return new Set(parts.map(Number).filter((id) => Number.isInteger(id) && id > 0))
}

/**
 * Fechar o mês de várias contas de uma vez (módulo 4). Cada conta fecha o seu mês pendente,
 * com o saldo do banco dela; as regras são as mesmas do fechamento de uma conta
 * (`prepareClosure`). Ou fecham todas, ou nenhuma: se uma não bate, nada é gravado.
 */
export default class BatchClosuresController {
  /** Tela com uma linha por conta pendente escolhida (`?contas=1,2`), ou todas as pendentes. */
  async show({ request, inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const wanted = wantedIds(request.input('contas'))
    const day = today()

    const active = await coupleAccounts(coupleId, { archived: false })
    const accounts = active.filter((account) => !wanted || wanted.has(account.id))
    const closed = await closedMonthsByAccount(accounts.map((account) => account.id))

    const items = []
    for (const account of accounts) {
      const month = pendingMonthOf(account, closed.get(account.id) ?? [], day)
      if (!month) continue
      const ready = await prepareClosure(account, month, day)
      if (!ready.allowed) continue
      items.push({
        account: {
          id: account.id,
          name: account.name,
          institution: account.institution,
          color: account.color,
        },
        month,
        summary: ready.summary,
        entryCount: ready.monthEntries.length,
      })
    }

    return inertia.render('fechamento_lote', { items, toleranceCents: CLOSURE_TOLERANCE_CENTS })
  }

  /** Confere todas; só grava (numa transação) se todas couberem na tolerância. */
  async store({ request, response, auth, session }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const userId = auth.getUserOrFail().id
    const { items } = await request.validateUsing(batchCloseValidator)
    const day = today()

    const errors: Record<string, string> = {}
    const toSave: { ready: ReadyClosure; result: ReturnType<typeof reconcileReady> }[] = []

    for (const [index, item] of items.entries()) {
      const account = await findAccountOrFail(coupleId, item.accountId)
      const ready = await prepareClosure(account, item.month, day)
      if (!ready.allowed) {
        errors[`items.${index}.form`] = ready.message
        continue
      }
      const result = reconcileReady(ready, item.reportedBalance)
      if (!result.canClose) {
        errors[`items.${index}.reportedBalance`] = toleranceMessage(result)
        continue
      }
      toSave.push({ ready, result })
    }

    if (Object.keys(errors).length > 0) {
      session.flashErrors({
        ...errors,
        form: 'Nenhum mês foi fechado: corrija as contas marcadas e tente de novo.',
      })
      return response.redirect().back()
    }

    await db.transaction(async (trx) => {
      for (const { ready, result } of toSave) await saveClosure(ready, result, userId, trx)
    })
    return response.redirect('/')
  }
}
