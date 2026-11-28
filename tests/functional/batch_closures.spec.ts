import { test } from '@japa/runner'
import { DateTime, Settings } from 'luxon'
import MonthlyClosure from '#models/monthly_closure'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }

/** Fixa o "hoje" do servidor (meio-dia, para o fuso não mudar o dia). */
function pinToday(date: string) {
  const millis = DateTime.fromISO(`${date}T12:00:00`).toMillis()
  Settings.now = () => millis
}

test.group('Fechar várias contas: tela', (group) => {
  group.each.teardown(() => {
    Settings.now = () => Date.now()
  })

  test('lista só as contas pendentes escolhidas, com os totais do mês', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const picpay = await createAccount(user, { name: 'PicPay', openingBalanceCents: 100_00 })
    const cdb = await createAccount(user, { name: 'CDB' })
    const emDia = await createAccount(user, { name: 'Em dia' })
    await closeMonth(emDia, user, '2026-01')
    await createEntry(picpay, user, 'deposit', 50_00, '2026-01-05')

    const all = await client.get('/fechar-mes').headers(inertia).loginAs(user)
    all.assertStatus(200)
    assert.equal(all.body().component, 'fechamento_lote')
    assert.deepEqual(
      all.body().props.items.map((item: any) => [item.account.name, item.month]),
      [
        ['PicPay', '2026-01'],
        ['CDB', '2026-01'],
      ]
    )
    assert.deepEqual(all.body().props.items[0].summary, {
      openingBalanceCents: 100_00,
      depositsCents: 50_00,
      yieldsCents: 0,
      withdrawalsCents: 0,
      expectedBalanceCents: 150_00,
    })
    assert.equal(all.body().props.items[0].entryCount, 1)

    const some = await client
      .get(`/fechar-mes?contas=${cdb.id},${emDia.id}`)
      .headers(inertia)
      .loginAs(user)
    assert.deepEqual(
      some.body().props.items.map((item: any) => item.account.name),
      ['CDB']
    )
  })

  test('não mostra contas de outro casal', async ({ client, assert }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const other = await createAccount(await createUser(), { name: 'Do outro casal' })

    const response = await client
      .get(`/fechar-mes?contas=${other.id}`)
      .headers(inertia)
      .loginAs(user)
    assert.lengthOf(response.body().props.items, 0)
  })
})

test.group('Fechar várias contas: gravar', (group) => {
  group.each.teardown(() => {
    Settings.now = () => Date.now()
  })

  test('fecha todas de uma vez quando todas batem', async ({ client, assert }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const picpay = await createAccount(user, { openingBalanceCents: 100_00 })
    const cdb = await createAccount(user)
    await createEntry(cdb, user, 'deposit', 20_00, '2026-01-05')

    const response = await client
      .post('/fechar-mes')
      .redirects(0)
      .loginAs(user)
      .json({
        items: [
          { accountId: picpay.id, month: '2026-01', reportedBalance: '100,03' },
          { accountId: cdb.id, month: '2026-01', reportedBalance: '20,00' },
        ],
      })

    response.assertStatus(302)
    assert.equal(response.header('location'), '/')
    const closures = await MonthlyClosure.query().orderBy('account_id')
    assert.deepEqual(
      closures.map((c) => [c.accountId, c.month, c.reportedBalanceCents, c.differenceCents]),
      [
        [picpay.id, '2026-01', 100_03, 3],
        [cdb.id, '2026-01', 20_00, 0],
      ]
    )
    assert.isTrue(closures.every((c) => c.closedBy === user.id))
  })

  test('se uma conta não bate, nenhuma fecha e o erro aponta a conta', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const picpay = await createAccount(user, { openingBalanceCents: 100_00 })
    const cdb = await createAccount(user)

    const response = await client
      .post('/fechar-mes')
      .redirects(0)
      .headers({ referer: '/fechar-mes' })
      .loginAs(user)
      .json({
        items: [
          { accountId: picpay.id, month: '2026-01', reportedBalance: '100,00' },
          { accountId: cdb.id, month: '2026-01', reportedBalance: '1,00' },
        ],
      })

    response.assertStatus(302)
    assert.lengthOf(await MonthlyClosure.all(), 0)
    const errors = response.flashMessage('errorsBag')
    assert.include(errors['items.1.reportedBalance'], 'A diferença de R$')
    assert.notProperty(errors, 'items.0.reportedBalance')
    assert.include(errors.form, 'Nenhum mês foi fechado')
  })

  test('respeita as regras do fechamento (mês ainda não terminou)', async ({ client, assert }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const account = await createAccount(user, { trackingSince: '2026-02' })

    const response = await client
      .post('/fechar-mes')
      .redirects(0)
      .headers({ referer: '/fechar-mes' })
      .loginAs(user)
      .json({ items: [{ accountId: account.id, month: '2026-02', reportedBalance: '0,00' }] })

    response.assertStatus(302)
    assert.lengthOf(await MonthlyClosure.all(), 0)
    assert.include(response.flashMessage('errorsBag')['items.0.form'], 'só pode ser fechado')
  })

  test('conta de outro casal dá 404 e nada é gravado', async ({ client, assert }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const mine = await createAccount(user)
    const other = await createAccount(await createUser())

    const response = await client
      .post('/fechar-mes')
      .redirects(0)
      .loginAs(user)
      .json({
        items: [
          { accountId: mine.id, month: '2026-01', reportedBalance: '0,00' },
          { accountId: other.id, month: '2026-01', reportedBalance: '0,00' },
        ],
      })

    response.assertStatus(404)
    assert.lengthOf(await MonthlyClosure.all(), 0)
  })

  test('recusa a mesma conta duas vezes e lista vazia', async ({ client, assert }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const account = await createAccount(user)

    for (const items of [
      [
        { accountId: account.id, month: '2026-01', reportedBalance: '0,00' },
        { accountId: account.id, month: '2026-01', reportedBalance: '0,00' },
      ],
      [],
    ]) {
      const response = await client
        .post('/fechar-mes')
        .redirects(0)
        .headers({ referer: '/fechar-mes' })
        .loginAs(user)
        .json({ items })
      response.assertStatus(302)
    }
    assert.lengthOf(await MonthlyClosure.all(), 0)
  })

  test('visitante é mandado ao login', async ({ client, assert }) => {
    for (const method of ['get', 'post'] as const) {
      const response = await client[method]('/fechar-mes').redirects(0)
      assert.equal(response.status(), 302, method)
      assert.equal(response.header('location'), '/entrar', method)
    }
  })
})
