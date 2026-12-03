import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Account from '#models/account'
import Entry from '#models/entry'
import Goal from '#models/goal'
import MonthlyClosure from '#models/monthly_closure'
import { AccountFactory } from '#database/factories/account_factory'
import { CoupleFactory } from '#database/factories/couple_factory'
import { EntryFactory } from '#database/factories/entry_factory'
import { UserFactory } from '#database/factories/user_factory'

async function accountWithUser() {
  const user = await UserFactory.with('couple').create()
  const account = await AccountFactory.merge({ coupleId: user.coupleId }).create()
  return { user, account }
}

const closureValues = {
  month: '2026-10',
  openingBalanceCents: 0,
  depositsCents: 100_00,
  yieldsCents: 1_00,
  withdrawalsCents: 0,
  expectedBalanceCents: 101_00,
  reportedBalanceCents: 101_00,
  differenceCents: 0,
}

test.group('Modelos e restrições do banco', () => {
  test('conta guarda saldo inicial, mês de início e cor', async ({ assert }) => {
    const couple = await CoupleFactory.create()
    const account = await AccountFactory.merge({
      coupleId: couple.id,
      openingBalanceCents: 15_000_00,
      trackingSince: '2025-06',
      color: '#23a776',
    }).create()

    const saved = await Account.findOrFail(account.id)
    assert.equal(saved.openingBalanceCents, 15_000_00)
    assert.equal(saved.trackingSince, '2025-06')
    assert.equal(saved.color, '#23a776')
    assert.isNull(saved.archivedAt)
    assert.isNull(saved.institution)
  })

  test('conta recusa cor desconhecida e saldo inicial negativo', async ({ assert }) => {
    const couple = await CoupleFactory.create()
    await assert.rejects(() => AccountFactory.merge({ coupleId: couple.id, color: 'red' }).create())
    await assert.rejects(() =>
      AccountFactory.merge({ coupleId: couple.id, color: '#ABCDEF' }).create()
    )
    await assert.rejects(() =>
      AccountFactory.merge({ coupleId: couple.id, openingBalanceCents: -1 }).create()
    )
  })

  test('lançamento guarda a data como dia, sem fuso', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    const entry = await EntryFactory.merge({
      accountId: account.id,
      createdBy: user.id,
      occurredOn: DateTime.fromISO('2026-11-27'),
    }).create()

    const row = await db.from('entries').where('id', entry.id).firstOrFail()
    assert.equal(row.occurred_on, '2026-11-27')

    const saved = await Entry.findOrFail(entry.id)
    assert.equal(saved.occurredOn.toISODate(), '2026-11-27')
  })

  test('lançamento recusa valor zero ou negativo e tipo desconhecido', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    const base = { accountId: account.id, createdBy: user.id }

    await assert.rejects(() => EntryFactory.merge({ ...base, amountCents: 0 }).create())
    await assert.rejects(() => EntryFactory.merge({ ...base, amountCents: -5 }).create())
    await assert.rejects(() => EntryFactory.merge({ ...base, type: 'transfer' as any }).create())
  })

  test('lançamento exige conta e autor existentes', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    await assert.rejects(() => EntryFactory.merge({ accountId: 9999, createdBy: user.id }).create())
    await assert.rejects(() =>
      EntryFactory.merge({ accountId: account.id, createdBy: 9999 }).create()
    )
  })

  test('conta carrega os lançamentos e o autor pela relação', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    await EntryFactory.merge({ accountId: account.id, createdBy: user.id }).createMany(2)

    const loaded = await Account.query().where('id', account.id).preload('entries').firstOrFail()
    assert.lengthOf(loaded.entries, 2)

    const entry = await Entry.query()
      .where('account_id', account.id)
      .preload('author')
      .firstOrFail()
    assert.equal(entry.author.id, user.id)
  })

  test('apagar a conta leva os lançamentos junto', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    await EntryFactory.merge({ accountId: account.id, createdBy: user.id }).create()

    await account.delete()
    assert.lengthOf(await Entry.all(), 0)
  })

  test('não apaga usuário que já lançou nem casal com usuários', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    await EntryFactory.merge({ accountId: account.id, createdBy: user.id }).create()

    await assert.rejects(() => user.delete())
    await assert.rejects(() => db.from('couples').where('id', user.coupleId).delete())
  })

  test('fechamento é único por conta e mês', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    const values = {
      ...closureValues,
      accountId: account.id,
      closedBy: user.id,
      closedAt: DateTime.now(),
    }

    await MonthlyClosure.create(values)
    // No Postgres um erro derruba a transação do teste inteira; a de dentro vira um savepoint.
    await assert.rejects(() =>
      db.transaction((trx) => MonthlyClosure.create(values, { client: trx }))
    )

    // outro mês da mesma conta, e o mesmo mês de outra conta, são permitidos
    await MonthlyClosure.create({ ...values, month: '2026-11' })
    const other = await AccountFactory.merge({ coupleId: user.coupleId }).create()
    await MonthlyClosure.create({ ...values, accountId: other.id })
    assert.lengthOf(await MonthlyClosure.all(), 3)
  })

  test('fechamento guarda reabertura opcional', async ({ assert }) => {
    const { user, account } = await accountWithUser()
    const closure = await MonthlyClosure.create({
      ...closureValues,
      accountId: account.id,
      closedBy: user.id,
      closedAt: DateTime.now(),
    })
    const saved = await MonthlyClosure.findOrFail(closure.id)
    assert.isNull(saved.reopenedAt)
    assert.isNull(saved.reopenedBy)
  })

  test('um casal tem no máximo uma meta', async ({ assert }) => {
    const couple = await CoupleFactory.create()
    await Goal.create({
      coupleId: couple.id,
      targetCents: 130_000_00,
      mode: 'by_date',
      targetMonth: '2028-06',
      monthlyAmountCents: null,
    })

    await assert.rejects(() =>
      Goal.create({
        coupleId: couple.id,
        targetCents: 100_000_00,
        mode: 'by_monthly_amount',
        targetMonth: null,
        monthlyAmountCents: 2_000_00,
      })
    )
  })

  test('meta recusa valor zero e modo desconhecido', async ({ assert }) => {
    const couple = await CoupleFactory.create()
    const base = { coupleId: couple.id, targetMonth: null, monthlyAmountCents: null }
    await assert.rejects(() => Goal.create({ ...base, targetCents: 0, mode: 'by_date' }))
    await assert.rejects(() => Goal.create({ ...base, targetCents: 10_00, mode: 'x' as any }))
  })
})
