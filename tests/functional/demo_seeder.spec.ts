import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import Account from '#models/account'
import Goal from '#models/goal'
import MonthlyClosure from '#models/monthly_closure'
import User from '#models/user'
import DemoSeeder, { DEMO_EMAILS, DEMO_PASSWORD } from '#database/seeders/demo_seeder'
import { computeBalance } from '#services/account_balance'
import { demoScenario } from '#database/demo/scenario'

async function runSeeder() {
  await new DemoSeeder(db.connection()).run()
}

test.group('Seeder de demonstração', () => {
  test('cria o casal, as duas pessoas, as contas, os fechamentos e a meta', async ({ assert }) => {
    await runSeeder()

    const users = await User.query().orderBy('id')
    assert.deepEqual(
      users.map((u) => u.email),
      [DEMO_EMAILS.you, DEMO_EMAILS.partner]
    )
    assert.equal(users[0].coupleId, users[1].coupleId)

    // a senha de demonstração funciona
    const verified = await User.verifyCredentials(DEMO_EMAILS.you, DEMO_PASSWORD)
    assert.equal(verified.id, users[0].id)

    const accounts = await Account.query().where('couple_id', users[0].coupleId).orderBy('id')
    assert.deepEqual(
      accounts.map((a) => [a.name, a.color]),
      [
        ['PicPay', '#7b68ff'],
        ['Reserva CDB', '#23a776'],
        ['Conta antiga', '#3b82f6'],
      ]
    )

    // jun/2025 a out/2026 = 17 meses por conta
    for (const account of accounts) {
      const closures = await MonthlyClosure.query().where('account_id', account.id).orderBy('month')
      assert.lengthOf(closures, 17)
      assert.equal(closures[0].month, '2025-06')
      assert.equal(closures[16].month, '2026-10')
      for (const closure of closures) {
        assert.equal(closure.differenceCents, 0)
        assert.isNull(closure.reopenedAt)
      }
    }

    const goal = await Goal.query().where('couple_id', users[0].coupleId).firstOrFail()
    assert.equal(goal.targetCents, 130_000_00)
    assert.equal(goal.mode, 'by_date')
    assert.equal(goal.targetMonth, '2028-06')
  })

  test('o total guardado bate com o cenário de demonstração', async ({ assert }) => {
    await runSeeder()

    let total = 0
    for (const account of await Account.query().preload('entries')) {
      total += computeBalance({
        openingBalanceCents: account.openingBalanceCents,
        entries: account.entries,
      })
    }
    assert.equal(total, demoScenario().totalCents)
  })

  test('cada fechamento parte do saldo informado no anterior', async ({ assert }) => {
    await runSeeder()

    for (const account of await Account.all()) {
      const closures = await MonthlyClosure.query().where('account_id', account.id).orderBy('month')
      assert.equal(closures[0].openingBalanceCents, account.openingBalanceCents)
      for (let i = 1; i < closures.length; i++) {
        assert.equal(closures[i].openingBalanceCents, closures[i - 1].reportedBalanceCents)
      }
    }
  })

  test('rodar de novo não duplica nada', async ({ assert }) => {
    await runSeeder()
    await runSeeder()

    assert.lengthOf(await User.all(), 2)
    assert.lengthOf(await Account.all(), 3)
    assert.lengthOf(await Goal.all(), 1)
  })
})
