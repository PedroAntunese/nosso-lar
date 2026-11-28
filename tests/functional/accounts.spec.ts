import { test } from '@japa/runner'
import Account from '#models/account'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }

test.group('Contas: lista', () => {
  test('mostra só as contas do casal, com saldo, total e arquivadas à parte', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const other = await createUser()

    const picpay = await createAccount(user, { name: 'PicPay', openingBalanceCents: 1_000_00 })
    await createEntry(picpay, user, 'deposit', 500_00)
    await createEntry(picpay, user, 'yield', 12_34)
    await createEntry(picpay, user, 'withdrawal', 200_00)
    const cdb = await createAccount(user, { name: 'CDB', color: '#23a776' })
    await closeMonth(cdb, user, '2026-02')
    await createAccount(user, { name: 'Antiga', archivedAt: picpay.createdAt })
    await createAccount(other, { name: 'Do outro casal', openingBalanceCents: 9_999_00 })

    const response = await client.get('/contas').headers(inertia).loginAs(user)
    response.assertStatus(200)
    const { props } = response.body()

    assert.deepEqual(
      props.accounts.map((a: any) => [a.name, a.balanceCents, a.lastClosedMonth]),
      [
        ['PicPay', 1_312_34, null],
        ['CDB', 0, '2026-02'],
      ]
    )
    assert.equal(props.totalCents, 1_312_34)
    assert.deepEqual(
      props.archivedAccounts.map((a: any) => a.name),
      ['Antiga']
    )
  })

  test('visitante é mandado ao login em todas as rotas de contas e lançamentos', async ({
    client,
    assert,
  }) => {
    const checks: [string, string][] = [
      ['get', '/contas/nova'],
      ['post', '/contas'],
      ['get', '/contas/1'],
      ['get', '/contas/1/editar'],
      ['put', '/contas/1'],
      ['post', '/contas/1/arquivar'],
      ['post', '/contas/1/desarquivar'],
      ['post', '/lancamentos'],
      ['put', '/lancamentos/1'],
      ['delete', '/lancamentos/1'],
    ]
    for (const [method, path] of checks) {
      const response = await (client as any)[method](path).redirects(0)
      assert.equal(response.status(), 302, `${method} ${path}`)
      assert.equal(response.header('location'), '/entrar', `${method} ${path}`)
    }
  })
})

test.group('Contas: criar', () => {
  test('cria a conta com saldo inicial em centavos e cor em minúsculas', async ({
    client,
    assert,
  }) => {
    const user = await createUser()

    const response = await client.post('/contas').redirects(0).loginAs(user).json({
      name: '  PicPay ',
      institution: 'Cofrinho',
      color: '#23A776',
      openingBalance: '1.234,56',
      trackingSince: '2026-03',
    })

    const account = await Account.firstOrFail()
    response.assertStatus(302)
    assert.equal(response.header('location'), `/contas/${account.id}`)
    assert.equal(account.coupleId, user.coupleId)
    assert.equal(account.name, 'PicPay')
    assert.equal(account.institution, 'Cofrinho')
    assert.equal(account.color, '#23a776')
    assert.strictEqual(account.openingBalanceCents, 123_456)
    assert.equal(account.trackingSince, '2026-03')
    assert.isNull(account.archivedAt)
  })

  test('sem saldo inicial e sem mês, vale zero e o mês atual', async ({ client, assert }) => {
    const user = await createUser()
    await client
      .post('/contas')
      .redirects(0)
      .loginAs(user)
      .json({ name: 'Reserva', color: '#7b68ff', institution: '', openingBalance: '' })

    const account = await Account.firstOrFail()
    assert.strictEqual(account.openingBalanceCents, 0)
    assert.isNull(account.institution)
    assert.match(account.trackingSince, /^\d{4}-(0[1-9]|1[0-2])$/)
  })

  test('mensagens de erro em português', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client
      .post('/contas')
      .redirects(0)
      .headers({ ...inertia, referer: '/contas/nova' })
      .loginAs(user)
      .json({ name: '', color: 'rosa', openingBalance: '12.50', trackingSince: '2026-13' })

    response.assertStatus(302)
    assert.lengthOf(await Account.all(), 0)
    assert.deepEqual(response.flashMessage('inputErrorsBag'), {
      name: ['Preencha o campo nome.'],
      color: ['Escolha uma cor válida para o cartão.'],
      openingBalance: ['Informe um valor válido, como 1.234,56.'],
      trackingSince: ['Informe o mês no formato AAAA-MM.'],
    })
  })

  test('saldo inicial negativo é recusado', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client
      .post('/contas')
      .redirects(0)
      .headers({ ...inertia, referer: '/contas/nova' })
      .loginAs(user)
      .json({ name: 'Conta', color: '#3b82f6', openingBalance: '-1,00' })

    assert.deepEqual(response.flashMessage('inputErrorsBag'), {
      openingBalance: ['O valor não pode ser negativo.'],
    })
    assert.lengthOf(await Account.all(), 0)
  })

  test('o formulário de nova conta abre', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client.get('/contas/nova').headers(inertia).loginAs(user)
    response.assertStatus(200)
    assert.equal(response.body().component, 'conta_form')
    assert.isNull(response.body().props.account)
    assert.isFalse(response.body().props.openingLocked)
  })
})

test.group('Contas: detalhe', () => {
  test('agrupa os lançamentos por mês, com totais e situação do mês', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { name: 'PicPay', trackingSince: '2026-01' })
    await createEntry(account, user, 'deposit', 300_00, '2026-02-05')
    await createEntry(account, user, 'deposit', 100_00, '2026-03-05', 'Aporte de março')
    await createEntry(account, user, 'yield', 3_21, '2026-03-20')
    await createEntry(account, user, 'withdrawal', 50_00, '2026-03-22')
    await closeMonth(account, user, '2026-02')

    const response = await client.get(`/contas/${account.id}`).headers(inertia).loginAs(user)
    response.assertStatus(200)
    const { props } = response.body()

    assert.equal(props.account.name, 'PicPay')
    assert.equal(props.account.balanceCents, 353_21)
    assert.equal(props.account.lastClosedMonth, '2026-02')

    const march = props.months.find((m: any) => m.month === '2026-03')
    const february = props.months.find((m: any) => m.month === '2026-02')
    assert.isFalse(march.closed)
    assert.equal(march.depositsCents, 100_00)
    assert.equal(march.yieldsCents, 3_21)
    assert.equal(march.withdrawalsCents, 50_00)
    assert.deepEqual(
      march.entries.map((e: any) => [e.occurredOn, e.title, e.author]),
      [
        ['2026-03-22', 'Saque', 'you'],
        ['2026-03-20', 'Rendimento', 'you'],
        ['2026-03-05', 'Aporte de março', 'you'],
      ]
    )
    assert.isTrue(february.closed)
    assert.equal(february.depositsCents, 300_00)
  })

  test('lançamento do par aparece como do par', async ({ client, assert }) => {
    const user = await createUser()
    const partner = await createUser()
    const account = await createAccount(user)
    await createEntry(account, partner, 'deposit', 10_00)

    const response = await client.get(`/contas/${account.id}`).headers(inertia).loginAs(user)
    const march = response.body().props.months.find((m: any) => m.month === '2026-03')
    assert.equal(march.entries[0].author, 'partner')
  })

  test('conta de outro casal dá 404', async ({ client }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createAccount(other)

    const show = await client.get(`/contas/${foreign.id}`).loginAs(user)
    show.assertStatus(404)
    const edit = await client.get(`/contas/${foreign.id}/editar`).loginAs(user)
    edit.assertStatus(404)
  })
})

test.group('Contas: editar', () => {
  test('muda nome, instituição, cor, saldo inicial e mês de início sem mês fechado', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })

    const response = await client.put(`/contas/${account.id}`).redirects(0).loginAs(user).json({
      name: 'Novo nome',
      institution: 'Banco',
      color: '#3b82f6',
      openingBalance: '250,50',
      trackingSince: '2025-12',
    })

    response.assertStatus(302)
    assert.equal(response.header('location'), `/contas/${account.id}`)
    await account.refresh()
    assert.equal(account.name, 'Novo nome')
    assert.equal(account.institution, 'Banco')
    assert.equal(account.color, '#3b82f6')
    assert.strictEqual(account.openingBalanceCents, 250_50)
    assert.equal(account.trackingSince, '2025-12')
  })

  test('com mês fechado, saldo inicial e mês de início ficam travados', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    await closeMonth(account, user, '2026-01')

    const locked = await client.get(`/contas/${account.id}/editar`).headers(inertia).loginAs(user)
    assert.isTrue(locked.body().props.openingLocked)

    const blocked = await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .headers({ ...inertia, referer: `/contas/${account.id}/editar` })
      .loginAs(user)
      .json({ name: 'X1', color: '#7b68ff', openingBalance: '999,00', trackingSince: '2026-01' })

    assert.match(String(blocked.flashMessage('errorsBag')?.form), /mês fechado/)
    await account.refresh()
    assert.strictEqual(account.openingBalanceCents, 100_00)
    assert.notEqual(account.name, 'X1', 'nada é salvo quando a edição é recusada')

    // o nome pode mudar se o saldo inicial e o início não mudarem
    const ok = await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .loginAs(user)
      .json({ name: 'Só o nome', color: '#7b68ff' })
    ok.assertStatus(302)
    await account.refresh()
    assert.equal(account.name, 'Só o nome')
    assert.strictEqual(account.openingBalanceCents, 100_00)
  })

  test('um mês reaberto não trava o saldo inicial', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    await closeMonth(account, user, '2026-01', true)

    await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .loginAs(user)
      .json({ name: 'Conta', color: '#7b68ff', openingBalance: '50,00' })
    await account.refresh()
    assert.strictEqual(account.openingBalanceCents, 50_00)
  })

  test('não deixa o início depois de um lançamento nem o saldo ficar negativo', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    await createEntry(account, user, 'withdrawal', 80_00, '2026-02-10')

    const late = await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .headers({ ...inertia, referer: '/x' })
      .loginAs(user)
      .json({ name: 'Conta', color: '#7b68ff', trackingSince: '2026-03' })
    assert.match(String(late.flashMessage('errorsBag')?.form), /02\/2026/)

    const negative = await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .headers({ ...inertia, referer: '/x' })
      .loginAs(user)
      .json({ name: 'Conta', color: '#7b68ff', openingBalance: '10,00' })
    assert.match(String(negative.flashMessage('errorsBag')?.form), /negativo/)

    await account.refresh()
    assert.strictEqual(account.openingBalanceCents, 100_00)
    assert.equal(account.trackingSince, '2026-01')
  })

  test('conta de outro casal dá 404 e não muda', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createAccount(other, { name: 'Original' })

    const response = await client
      .put(`/contas/${foreign.id}`)
      .loginAs(user)
      .json({ name: 'Invadida', color: '#3b82f6' })
    response.assertStatus(404)
    await foreign.refresh()
    assert.equal(foreign.name, 'Original')
  })

  test('conta arquivada não é editada', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user, { name: 'Antiga' })
    await client.post(`/contas/${account.id}/arquivar`).redirects(0).loginAs(user)

    await client
      .put(`/contas/${account.id}`)
      .redirects(0)
      .loginAs(user)
      .json({ name: 'Nova', color: '#7b68ff' })
    await account.refresh()
    assert.equal(account.name, 'Antiga')
  })
})

test.group('Contas: arquivar (D25)', () => {
  test('arquiva com saldo zero e a conta sai da lista de ativas', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    await createEntry(account, user, 'deposit', 50_00)
    await createEntry(account, user, 'withdrawal', 50_00)

    const response = await client.post(`/contas/${account.id}/arquivar`).redirects(0).loginAs(user)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/contas')
    await account.refresh()
    assert.isNotNull(account.archivedAt)

    const list = await client.get('/contas').headers(inertia).loginAs(user)
    assert.lengthOf(list.body().props.accounts, 0)
    assert.lengthOf(list.body().props.archivedAccounts, 1)
  })

  test('com saldo diferente de zero, não arquiva', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 10_00 })

    const response = await client
      .post(`/contas/${account.id}/arquivar`)
      .redirects(0)
      .headers({ ...inertia, referer: `/contas/${account.id}` })
      .loginAs(user)
    assert.match(String(response.flashMessage('errorsBag')?.form), /saldo zero/)
    await account.refresh()
    assert.isNull(account.archivedAt)
  })

  test('desarquiva e volta a receber lançamentos', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    await client.post(`/contas/${account.id}/arquivar`).redirects(0).loginAs(user)
    await account.refresh()
    assert.isNotNull(account.archivedAt)

    const response = await client
      .post(`/contas/${account.id}/desarquivar`)
      .redirects(0)
      .loginAs(user)
    response.assertStatus(302)
    await account.refresh()
    assert.isNull(account.archivedAt)
  })

  test('conta de outro casal dá 404 ao arquivar e desarquivar', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createAccount(other)

    const archive = await client.post(`/contas/${foreign.id}/arquivar`).loginAs(user)
    archive.assertStatus(404)
    const unarchive = await client.post(`/contas/${foreign.id}/desarquivar`).loginAs(user)
    unarchive.assertStatus(404)
    await foreign.refresh()
    assert.isNull(foreign.archivedAt)
  })
})
