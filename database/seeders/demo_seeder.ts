import { DateTime } from 'luxon'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import db from '@adonisjs/lucid/services/db'
import Account from '#models/account'
import Couple from '#models/couple'
import Entry from '#models/entry'
import Goal from '#models/goal'
import MonthlyClosure from '#models/monthly_closure'
import User from '#models/user'
import { computeBalance } from '#services/account_balance'
import { reconcileClosure } from '#services/closure_reconciliation'
import { demoSnapshot } from '#services/demo_data'
import { addMonths, monthOfDate, monthRange } from '#utils/year_month'
import type { Cents } from '#utils/money'

export const DEMO_PASSWORD = 'nossolar123'
export const DEMO_EMAILS = { you: 'demo@nossolar.app', partner: 'par@nossolar.app' } as const

/** Último mês fechado no cenário de demonstração. */
const LAST_CLOSED_MONTH = '2026-10'
/** Primeiro mês acompanhado, igual ao de `demo_data.ts`. */
const TRACKING_SINCE = '2025-06'
/** O que a "Conta antiga" já tinha quando o acompanhamento começou (ver `demo_data.ts`). */
const OPENING_BALANCES: Record<string, Cents> = { 'Conta antiga': 15_000_00 }

/**
 * Casal de demonstração com os mesmos números das telas fictícias
 * (`demo_data.ts`): 3 contas, lançamentos de jun/2025 a nov/2026, fechamentos
 * até out/2026 e a meta do apartamento.
 *
 *   node ace db:seed --files database/seeders/demo_seeder.ts
 *
 * Entra com `demo@nossolar.app` ou `par@nossolar.app`, senha `nossolar123`.
 * Roda de novo sem duplicar: se o casal de demonstração já existe, não faz nada.
 */
export default class DemoSeeder extends BaseSeeder {
  static environment = ['development', 'test']

  async run() {
    const existing = await User.findBy('email', DEMO_EMAILS.you)
    if (existing) {
      console.log('Casal de demonstração já existe; nada a fazer.')
      return
    }

    const snapshot = demoSnapshot()

    await db.transaction(async (trx) => {
      const opts = { client: trx }
      const couple = await Couple.create({}, opts)

      const you = await User.create(
        {
          coupleId: couple.id,
          fullName: 'Pedro Demo',
          email: DEMO_EMAILS.you,
          password: DEMO_PASSWORD,
        },
        opts
      )
      const partner = await User.create(
        {
          coupleId: couple.id,
          fullName: 'Par Demo',
          email: DEMO_EMAILS.partner,
          password: DEMO_PASSWORD,
        },
        opts
      )
      const authors = { you: you.id, partner: partner.id }

      // Contas, na mesma ordem e com as mesmas cores das telas fictícias.
      const accountIds = new Map<number, number>()
      const accounts: Account[] = []
      for (const demo of snapshot.accounts) {
        const account = await Account.create(
          {
            coupleId: couple.id,
            name: demo.name,
            institution: demo.institution,
            color: demo.color,
            openingBalanceCents: OPENING_BALANCES[demo.name] ?? 0,
            trackingSince: TRACKING_SINCE,
          },
          opts
        )
        accountIds.set(demo.id, account.id)
        accounts.push(account)
      }

      // Lançamentos: do mais antigo ao mais novo, para os ids seguirem o tempo.
      const entries = [...snapshot.entries].sort((a, b) =>
        a.occurredOn === b.occurredOn ? a.id - b.id : a.occurredOn < b.occurredOn ? -1 : 1
      )
      await Entry.createMany(
        entries.map((entry) => ({
          accountId: accountIds.get(entry.accountId)!,
          type: entry.type,
          amountCents: entry.amountCents,
          occurredOn: DateTime.fromISO(entry.occurredOn),
          note: entry.title,
          createdBy: authors[entry.author],
        })),
        opts
      )

      // Fechamentos mês a mês, até out/2026, usando a mesma regra do app.
      for (const [index, account] of accounts.entries()) {
        const accountEntries = entries.filter((e) => accountIds.get(e.accountId) === account.id)
        let opening = account.openingBalanceCents

        for (const month of monthRange(TRACKING_SINCE, LAST_CLOSED_MONTH)) {
          const monthEntries = accountEntries.filter((e) => monthOfDate(e.occurredOn) === month)
          const expected = computeBalance({ openingBalanceCents: opening, entries: monthEntries })
          const result = reconcileClosure({
            openingBalanceCents: opening,
            entries: monthEntries,
            reportedBalanceCents: expected,
          })

          await MonthlyClosure.create(
            {
              accountId: account.id,
              month,
              openingBalanceCents: result.openingBalanceCents,
              depositsCents: result.depositsCents,
              yieldsCents: result.yieldsCents,
              withdrawalsCents: result.withdrawalsCents,
              expectedBalanceCents: result.expectedBalanceCents,
              reportedBalanceCents: result.reportedBalanceCents,
              differenceCents: result.differenceCents,
              // Fechou no começo do mês seguinte, alternando quem fechou.
              closedAt: DateTime.fromISO(`${addMonths(month, 1)}-03T12:00:00`),
              closedBy: index % 2 === 0 ? you.id : partner.id,
            },
            opts
          )
          opening = result.reportedBalanceCents
        }
      }

      // Meta: a mesma das telas fictícias, por data-alvo.
      await Goal.create(
        {
          coupleId: couple.id,
          targetCents: snapshot.goal.targetCents,
          mode: 'by_date',
          targetMonth: snapshot.goal.targetMonth,
          monthlyAmountCents: null,
        },
        opts
      )
    })
  }
}
