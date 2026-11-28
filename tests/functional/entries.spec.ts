import { test } from '@japa/runner'
import Entry from '#models/entry'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1', 'referer': '/contas/1' }

test.group('Lançamentos: criar', () => {
  test('grava o valor em centavos, o tipo, a data, a observação e quem lançou', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user)

    const response = await client
      .post('/lancamentos')
      .redirects(0)
      .headers({ referer: `/contas/${account.id}` })
      .loginAs(user)
      .json({
        accountId: account.id,
        type: 'deposit',
        amount: '1.234,56',
        occurredOn: '2026-03-15',
        note: '  Primeiro aporte ',
      })

    response.assertStatus(302)
    assert.equal(response.header('location'), `/contas/${account.id}`)
    const entry = await Entry.firstOrFail()
    assert.equal(entry.accountId, account.id)
    assert.equal(entry.type, 'deposit')
    assert.strictEqual(entry.amountCents, 123_456)
    assert.equal(entry.occurredOn.toISODate(), '2026-03-15')
    assert.equal(entry.note, 'Primeiro aporte')
    assert.equal(entry.createdBy, user.id)
  })

  test('aceita rendimento e saque, vários rendimentos no mesmo mês (D11)', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    const post = (body: object) =>
      client
        .post('/lancamentos')
        .redirects(0)
        .loginAs(user)
        .json({ accountId: account.id, occurredOn: '2026-03-15', ...body })

    await post({ type: 'yield', amount: '1,00' })
    await post({ type: 'yield', amount: '2,00' })
    await post({ type: 'withdrawal', amount: '50' })

    const entries = await Entry.query().orderBy('id')
    assert.deepEqual(
      entries.map((e) => [e.type, e.amountCents]),
      [
        ['yield', 100],
        ['yield', 200],
        ['withdrawal', 50_00],
      ]
    )
  })

  test('valor zero, negativo, mal escrito ou em branco é recusado, em português', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const send = async (amount: string) => {
      const response = await client
        .post('/lancamentos')
        .redirects(0)
        .headers(inertia)
        .loginAs(user)
        .json({ accountId: account.id, type: 'deposit', amount, occurredOn: '2026-03-15' })
      return response.flashMessage('inputErrorsBag')
    }

    assert.deepEqual(await send('0,00'), { amount: ['O valor deve ser maior que zero.'] })
    assert.deepEqual(await send('-5,00'), { amount: ['O valor deve ser maior que zero.'] })
    assert.deepEqual(await send('12.50'), { amount: ['Informe um valor válido, como 1.234,56.'] })
    assert.deepEqual(await send('abc'), { amount: ['Informe um valor válido, como 1.234,56.'] })
    assert.deepEqual(await send(''), { amount: ['Preencha o campo valor.'] })
    assert.lengthOf(await Entry.all(), 0)
  })

  test('tipo, data e conta inválidos são recusados', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client
      .post('/lancamentos')
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
      .json({ accountId: 'x', type: 'doacao', amount: '1,00', occurredOn: '2026-02-30' })

    const errors = response.flashMessage('inputErrorsBag')
    assert.property(errors, 'accountId')
    assert.deepEqual(errors.type, ['Escolha uma opção válida em tipo.'])
    assert.deepEqual(errors.occurredOn, ['Informe uma data válida.'])
    assert.lengthOf(await Entry.all(), 0)
  })

  test('data antes do mês de início da conta é bloqueada (D21)', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user, { trackingSince: '2026-03' })

    const response = await client
      .post('/lancamentos')
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
      .json({ accountId: account.id, type: 'deposit', amount: '10,00', occurredOn: '2026-02-28' })

    assert.match(String(response.flashMessage('errorsBag')?.occurredOn), /mês de início.*03\/2026/)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('mês fechado bloqueia o lançamento (D14); mês reaberto não', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    await closeMonth(account, user, '2026-03')
    await closeMonth(account, user, '2026-04', true)
    const post = (occurredOn: string) =>
      client
        .post('/lancamentos')
        .redirects(0)
        .headers(inertia)
        .loginAs(user)
        .json({ accountId: account.id, type: 'deposit', amount: '10,00', occurredOn })

    const blocked = await post('2026-03-31')
    assert.match(String(blocked.flashMessage('errorsBag')?.occurredOn), /03\/2026 está fechado/)
    assert.lengthOf(await Entry.all(), 0)

    await post('2026-04-01')
    await post('2026-05-01')
    assert.lengthOf(await Entry.all(), 2)
  })

  test('saque maior que o saldo é bloqueado (D23); igual ao saldo passa', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    await createEntry(account, user, 'deposit', 50_00)
    const withdraw = (amount: string) =>
      client
        .post('/lancamentos')
        .redirects(0)
        .headers(inertia)
        .loginAs(user)
        .json({ accountId: account.id, type: 'withdrawal', amount, occurredOn: '2026-03-20' })

    const blocked = await withdraw('150,01')
    assert.match(
      String(blocked.flashMessage('errorsBag')?.amount),
      /Saque maior que o saldo.*R\$ 150,00/
    )
    assert.lengthOf(await Entry.all(), 1)

    await withdraw('150,00')
    assert.lengthOf(await Entry.all(), 2)
  })

  test('conta arquivada não recebe lançamentos (D25)', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    await client.post(`/contas/${account.id}/arquivar`).redirects(0).loginAs(user)

    const response = await client
      .post('/lancamentos')
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
      .json({ accountId: account.id, type: 'deposit', amount: '10,00', occurredOn: '2026-03-20' })

    assert.match(String(response.flashMessage('errorsBag')?.form), /arquivada/)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('conta de outro casal dá 404 e nada é gravado', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createAccount(other)

    const response = await client
      .post('/lancamentos')
      .loginAs(user)
      .json({ accountId: foreign.id, type: 'deposit', amount: '10,00', occurredOn: '2026-03-20' })

    response.assertStatus(404)
    assert.lengthOf(await Entry.all(), 0)
  })
})

test.group('Lançamentos: editar', () => {
  test('altera tipo, valor, data e observação', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, user, 'deposit', 10_00, '2026-03-10')

    const response = await client
      .put(`/lancamentos/${entry.id}`)
      .redirects(0)
      .loginAs(user)
      .json({ type: 'yield', amount: '12,34', occurredOn: '2026-04-02', note: 'Ajuste' })

    response.assertStatus(302)
    await entry.refresh()
    assert.equal(entry.type, 'yield')
    assert.strictEqual(entry.amountCents, 12_34)
    assert.equal(entry.occurredOn.toISODate(), '2026-04-02')
    assert.equal(entry.note, 'Ajuste')
    assert.equal(entry.createdBy, user.id)
  })

  test('lançamento do par pode ser editado, e continua sendo do par', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const partner = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, partner, 'deposit', 10_00)

    await client
      .put(`/lancamentos/${entry.id}`)
      .redirects(0)
      .loginAs(user)
      .json({ type: 'deposit', amount: '20,00', occurredOn: '2026-03-10' })
    await entry.refresh()
    assert.strictEqual(entry.amountCents, 20_00)
    assert.equal(entry.createdBy, partner.id)
  })

  test('mês fechado bloqueia editar, de e para ele (D14)', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const inClosed = await createEntry(account, user, 'deposit', 10_00, '2026-03-10')
    const inOpen = await createEntry(account, user, 'deposit', 10_00, '2026-04-10')
    await closeMonth(account, user, '2026-03')

    const edit = (id: number, occurredOn: string) =>
      client
        .put(`/lancamentos/${id}`)
        .redirects(0)
        .headers(inertia)
        .loginAs(user)
        .json({ type: 'deposit', amount: '99,00', occurredOn })

    const fromClosed = await edit(inClosed.id, '2026-03-10')
    assert.match(String(fromClosed.flashMessage('errorsBag')?.occurredOn), /fechado/)
    const toClosed = await edit(inOpen.id, '2026-03-12')
    assert.match(String(toClosed.flashMessage('errorsBag')?.occurredOn), /fechado/)

    await inClosed.refresh()
    await inOpen.refresh()
    assert.strictEqual(inClosed.amountCents, 10_00)
    assert.strictEqual(inOpen.amountCents, 10_00)
    assert.equal(inOpen.occurredOn.toISODate(), '2026-04-10')
  })

  test('editar não pode deixar o saldo negativo (D23)', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    await createEntry(account, user, 'deposit', 100_00)
    const withdrawal = await createEntry(account, user, 'withdrawal', 40_00)

    const edit = (amount: string) =>
      client
        .put(`/lancamentos/${withdrawal.id}`)
        .redirects(0)
        .headers(inertia)
        .loginAs(user)
        .json({ type: 'withdrawal', amount, occurredOn: '2026-03-10' })

    const blocked = await edit('100,01')
    assert.match(String(blocked.flashMessage('errorsBag')?.amount), /negativo/)
    await withdrawal.refresh()
    assert.strictEqual(withdrawal.amountCents, 40_00)

    await edit('100,00')
    await withdrawal.refresh()
    assert.strictEqual(withdrawal.amountCents, 100_00)
  })

  test('lançamento de outro casal dá 404 e não muda', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createEntry(await createAccount(other), other, 'deposit', 10_00)

    const response = await client
      .put(`/lancamentos/${foreign.id}`)
      .loginAs(user)
      .json({ type: 'deposit', amount: '99,00', occurredOn: '2026-03-10' })

    response.assertStatus(404)
    await foreign.refresh()
    assert.strictEqual(foreign.amountCents, 10_00)
  })
})

test.group('Lançamentos: excluir', () => {
  test('exclui o lançamento', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, user, 'deposit', 10_00)

    const response = await client.delete(`/lancamentos/${entry.id}`).redirects(0).loginAs(user)
    response.assertStatus(302)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('mês fechado bloqueia excluir (D14)', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, user, 'deposit', 10_00, '2026-03-10')
    await closeMonth(account, user, '2026-03')

    const response = await client
      .delete(`/lancamentos/${entry.id}`)
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
    assert.match(String(response.flashMessage('errorsBag')?.occurredOn), /fechado/)
    assert.lengthOf(await Entry.all(), 1)
  })

  test('excluir um aporte que deixaria o saldo negativo é bloqueado (D23)', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const deposit = await createEntry(account, user, 'deposit', 100_00)
    await createEntry(account, user, 'withdrawal', 60_00)

    const response = await client
      .delete(`/lancamentos/${deposit.id}`)
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
    assert.match(String(response.flashMessage('errorsBag')?.amount), /negativo/)
    assert.lengthOf(await Entry.all(), 2)
  })

  test('lançamento de conta arquivada não é excluído', async ({ client, assert }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, user, 'deposit', 10_00)
    await account.merge({ archivedAt: account.createdAt }).save()

    await client.delete(`/lancamentos/${entry.id}`).redirects(0).headers(inertia).loginAs(user)
    assert.lengthOf(await Entry.all(), 1)
  })

  test('lançamento de outro casal dá 404 e continua lá', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createEntry(await createAccount(other), other, 'deposit', 10_00)

    const response = await client.delete(`/lancamentos/${foreign.id}`).loginAs(user)
    response.assertStatus(404)
    assert.lengthOf(await Entry.all(), 1)
  })
})

test.group('Painel com dados reais', () => {
  test('mostra as contas ativas e os 6 lançamentos mais recentes do casal', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const other = await createUser()
    const account = await createAccount(user, { name: 'PicPay' })
    const archived = await createAccount(user, {
      name: 'Antiga',
      archivedAt: account.createdAt,
    })
    const foreign = await createAccount(other, { name: 'Alheia' })

    for (let day = 1; day <= 7; day++) {
      await createEntry(account, user, 'deposit', day * 1_00, `2026-03-0${day}`)
    }
    await createEntry(archived, user, 'deposit', 1_00, '2026-03-30')
    await createEntry(foreign, other, 'deposit', 1_00, '2026-03-31')

    const response = await client.get('/').headers(inertia).loginAs(user)
    const { props } = response.body()

    assert.deepEqual(
      props.accounts.map((a: any) => [a.name, a.balanceCents]),
      [['PicPay', 28_00]]
    )
    assert.deepEqual(
      props.recentEntries.map((e: any) => e.occurredOn),
      ['2026-03-07', '2026-03-06', '2026-03-05', '2026-03-04', '2026-03-03', '2026-03-02']
    )
    assert.isTrue(props.recentEntries.every((e: any) => e.accountName === 'PicPay'))
  })

  test('casal sem contas abre o painel vazio', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client.get('/').headers(inertia).loginAs(user)
    response.assertStatus(200)
    assert.deepEqual(response.body().props.accounts, [])
    assert.deepEqual(response.body().props.recentEntries, [])
  })
})
