import { test } from '@japa/runner'
import { DateTime, Settings } from 'luxon'
import Entry from '#models/entry'
import MonthlyClosure from '#models/monthly_closure'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }

/** Fixa o "hoje" do servidor (meio-dia, para o fuso não mudar o dia). */
function pinToday(date: string) {
  const millis = DateTime.fromISO(`${date}T12:00:00`).toMillis()
  Settings.now = () => millis
}

function useRealClock() {
  Settings.now = () => Date.now()
}

test.group('Fechamento: tela', (group) => {
  group.each.teardown(useRealClock)

  test('mostra os totais do mês, com saldo inicial da conta no mês de início (D21)', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-10')
    const user = await createUser()
    const account = await createAccount(user, { name: 'PicPay', openingBalanceCents: 1_000_00 })
    await createEntry(account, user, 'deposit', 500_00, '2026-01-05')
    await createEntry(account, user, 'yield', 12_34, '2026-01-31')
    await createEntry(account, user, 'withdrawal', 200_00, '2026-01-20')
    await createEntry(account, user, 'deposit', 999_00, '2026-02-01')

    const response = await client
      .get(`/contas/${account.id}/fechar/2026-01`)
      .headers(inertia)
      .loginAs(user)

    response.assertStatus(200)
    const { props, component } = response.body()
    assert.equal(component, 'fechamento')
    assert.equal(props.status, 'ready')
    assert.equal(props.account.name, 'PicPay')
    assert.equal(props.toleranceCents, 5)
    assert.equal(props.entryCount, 3)
    assert.deepEqual(props.summary, {
      openingBalanceCents: 1_000_00,
      depositsCents: 500_00,
      yieldsCents: 12_34,
      withdrawalsCents: 200_00,
      expectedBalanceCents: 1_312_34,
    })
  })

  test('o saldo inicial do mês seguinte é o saldo informado no fechamento anterior', async ({
    client,
    assert,
  }) => {
    pinToday('2026-03-05')
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 1_000_00 })
    await closeMonth(account, user, '2026-01')
    await MonthlyClosure.query()
      .where('month', '2026-01')
      .update({ reported_balance_cents: 1_050_00 })
    await createEntry(account, user, 'yield', 10_00, '2026-02-15')

    const response = await client
      .get(`/contas/${account.id}/fechar/2026-02`)
      .headers(inertia)
      .loginAs(user)

    const { props } = response.body()
    assert.equal(props.status, 'ready')
    assert.equal(props.summary.openingBalanceCents, 1_050_00)
    assert.equal(props.summary.expectedBalanceCents, 1_060_00)
  })

  test('mês fechado mostra o que ficou gravado; mês fora de ordem fica bloqueado', async ({
    client,
    assert,
  }) => {
    pinToday('2026-05-05')
    const user = await createUser()
    const account = await createAccount(user)
    await closeMonth(account, user, '2026-01')

    const closed = await client
      .get(`/contas/${account.id}/fechar/2026-01`)
      .headers(inertia)
      .loginAs(user)
    assert.equal(closed.body().props.status, 'closed')
    assert.equal(closed.body().props.closure.closedBy, user.fullName ?? user.email)

    const outOfOrder = await client
      .get(`/contas/${account.id}/fechar/2026-03`)
      .headers(inertia)
      .loginAs(user)
    assert.equal(outOfOrder.body().props.status, 'blocked')
    assert.match(outOfOrder.body().props.blockMessage, /Feche 02\/2026 antes/)
    assert.isNull(outOfOrder.body().props.summary)
  })

  test('mês atual antes do último dia e mês futuro ficam bloqueados', async ({
    client,
    assert,
  }) => {
    pinToday('2026-01-30')
    const user = await createUser()
    const account = await createAccount(user)
    const get = (month: string) =>
      client.get(`/contas/${account.id}/fechar/${month}`).headers(inertia).loginAs(user)

    const current = await get('2026-01')
    assert.equal(current.body().props.status, 'blocked')
    assert.match(current.body().props.blockMessage, /a partir de 31\/01\/2026/)
    const future = await get('2026-02')
    assert.equal(future.body().props.status, 'blocked')

    pinToday('2026-01-31')
    const lastDay = await get('2026-01')
    assert.equal(lastDay.body().props.status, 'ready')
  })

  test('mês com formato inválido dá 404', async ({ client }) => {
    const user = await createUser()
    const account = await createAccount(user)
    const response = await client
      .get(`/contas/${account.id}/fechar/2026-13`)
      .headers(inertia)
      .loginAs(user)
    response.assertStatus(404)
  })
})

test.group('Fechamento: fechar o mês', (group) => {
  group.each.teardown(useRealClock)

  const close = (client: any, user: any, accountId: number, month: string, body: object = {}) =>
    client
      .post(`/contas/${accountId}/fechar/${month}`)
      .redirects(0)
      .headers({ ...inertia, referer: `/contas/${accountId}/fechar/${month}` })
      .loginAs(user)
      .json(body)

  test('grava os totais recalculados no servidor, quem fechou e quando', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-02')
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 1_000_00 })
    await createEntry(account, user, 'deposit', 500_00, '2026-01-05')
    await createEntry(account, user, 'yield', 12_34, '2026-01-31')
    await createEntry(account, user, 'withdrawal', 200_00, '2026-01-20')

    const response = await close(client, user, account.id, '2026-01', {
      reportedBalance: '1.312,34',
      // O servidor ignora totais vindos da tela.
      depositsCents: 999_999,
      expectedBalanceCents: 1,
      differenceCents: 0,
    })

    response.assertStatus(302)
    assert.equal(response.header('location'), `/contas/${account.id}`)
    const closure = await MonthlyClosure.firstOrFail()
    assert.equal(closure.accountId, account.id)
    assert.equal(closure.month, '2026-01')
    assert.strictEqual(closure.openingBalanceCents, 1_000_00)
    assert.strictEqual(closure.depositsCents, 500_00)
    assert.strictEqual(closure.yieldsCents, 12_34)
    assert.strictEqual(closure.withdrawalsCents, 200_00)
    assert.strictEqual(closure.expectedBalanceCents, 1_312_34)
    assert.strictEqual(closure.reportedBalanceCents, 1_312_34)
    assert.strictEqual(closure.differenceCents, 0)
    assert.equal(closure.closedBy, user.id)
    assert.equal(closure.closedAt.toISODate(), '2026-02-02')
    assert.isNull(closure.reopenedAt)
    assert.isNull(closure.reopenedBy)
  })

  test('tolerância de R$ 0,05: 5 centavos de diferença fecham, 6 não (D13)', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-02')
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })

    const over = await close(client, user, account.id, '2026-01', { reportedBalance: '100,06' })
    assert.match(
      String(over.flashMessage('errorsBag')?.reportedBalance),
      /R\$ 0,06 passa de R\$ 0,05/
    )
    assert.lengthOf(await MonthlyClosure.all(), 0)

    const under = await close(client, user, account.id, '2026-01', { reportedBalance: '99,94' })
    assert.isDefined(under.flashMessage('errorsBag')?.reportedBalance)
    assert.lengthOf(await MonthlyClosure.all(), 0)

    await close(client, user, account.id, '2026-01', { reportedBalance: '100,05' })
    const closure = await MonthlyClosure.firstOrFail()
    assert.strictEqual(closure.differenceCents, 5)
    assert.strictEqual(closure.expectedBalanceCents, 100_00)
  })

  test('o saldo informado vira o saldo inicial do mês seguinte', async ({ client, assert }) => {
    pinToday('2026-03-01')
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })
    await createEntry(account, user, 'deposit', 50_00, '2026-02-10')

    await close(client, user, account.id, '2026-01', { reportedBalance: '100,03' })
    await close(client, user, account.id, '2026-02', { reportedBalance: '150,00' })

    const february = await MonthlyClosure.query().where('month', '2026-02').firstOrFail()
    assert.strictEqual(february.openingBalanceCents, 100_03)
    assert.strictEqual(february.expectedBalanceCents, 150_03)
    assert.strictEqual(february.differenceCents, -3)
  })

  test('exige a ordem (D26): não fecha o mês se o anterior está aberto', async ({
    client,
    assert,
  }) => {
    pinToday('2026-04-01')
    const user = await createUser()
    const account = await createAccount(user)

    const response = await close(client, user, account.id, '2026-02', { reportedBalance: '0,00' })
    assert.match(String(response.flashMessage('errorsBag')?.form), /Feche 01\/2026 antes/)
    assert.lengthOf(await MonthlyClosure.all(), 0)
  })

  test('mês atual só fecha a partir do último dia; mês futuro nunca', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user)

    pinToday('2026-01-30')
    const early = await close(client, user, account.id, '2026-01', { reportedBalance: '0,00' })
    assert.match(String(early.flashMessage('errorsBag')?.form), /a partir de 31\/01\/2026/)

    pinToday('2026-01-31')
    const future = await close(client, user, account.id, '2026-02', { reportedBalance: '0,00' })
    assert.isDefined(future.flashMessage('errorsBag')?.form)
    assert.lengthOf(await MonthlyClosure.all(), 0)

    await close(client, user, account.id, '2026-01', { reportedBalance: '0,00' })
    assert.lengthOf(await MonthlyClosure.all(), 1)
  })

  test('conta arquivada e mês já fechado não fecham', async ({ client, assert }) => {
    pinToday('2026-04-01')
    const user = await createUser()
    const archived = await createAccount(user, { archivedAt: DateTime.now() })
    const blocked = await close(client, user, archived.id, '2026-01', { reportedBalance: '0,00' })
    assert.match(String(blocked.flashMessage('errorsBag')?.form), /arquivada/)

    const account = await createAccount(user)
    await closeMonth(account, user, '2026-01')
    const again = await close(client, user, account.id, '2026-01', { reportedBalance: '5,00' })
    assert.match(String(again.flashMessage('errorsBag')?.form), /já está fechado/)
    const closure = await MonthlyClosure.query().where('account_id', account.id).firstOrFail()
    assert.strictEqual(closure.reportedBalanceCents, 0)
    assert.lengthOf(await MonthlyClosure.all(), 1)
  })

  test('saldo informado vazio, mal escrito ou negativo é recusado, em português', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-02')
    const user = await createUser()
    const account = await createAccount(user)

    for (const reportedBalance of ['', 'abc', '12.50', '-1,00']) {
      const response = await close(client, user, account.id, '2026-01', { reportedBalance })
      const message = response.flashMessage('inputErrorsBag')?.reportedBalance
      assert.isDefined(message, reportedBalance)
    }
    const invalid = await close(client, user, account.id, '2026-01', { reportedBalance: 'abc' })
    assert.match(String(invalid.flashMessage('inputErrorsBag')?.reportedBalance), /valor válido/)
    assert.lengthOf(await MonthlyClosure.all(), 0)
  })

  test('conta de outro casal dá 404 e não grava', async ({ client, assert }) => {
    pinToday('2026-02-02')
    const user = await createUser()
    const other = await createUser()
    const theirs = await createAccount(other)

    const show = await client
      .get(`/contas/${theirs.id}/fechar/2026-01`)
      .headers(inertia)
      .loginAs(user)
    show.assertStatus(404)
    const store = await close(client, user, theirs.id, '2026-01', { reportedBalance: '0,00' })
    store.assertStatus(404)
    const reopen = await client
      .post(`/contas/${theirs.id}/reabrir/2026-01`)
      .redirects(0)
      .loginAs(user)
    reopen.assertStatus(404)
    assert.lengthOf(await MonthlyClosure.all(), 0)
  })

  test('visitante é mandado ao login nas rotas de fechamento', async ({ client, assert }) => {
    const checks: [string, string][] = [
      ['get', '/contas/1/fechar/2026-01'],
      ['post', '/contas/1/fechar/2026-01'],
      ['post', '/contas/1/reabrir/2026-01'],
    ]
    for (const [method, path] of checks) {
      const response = await (client as any)[method](path).redirects(0)
      assert.equal(response.status(), 302, `${method} ${path}`)
      assert.match(response.header('location'), /\/entrar/)
    }
  })
})

test.group('Fechamento: travar e reabrir', (group) => {
  group.each.teardown(useRealClock)

  const post = (client: any, user: any, path: string, body: object = {}) =>
    client
      .post(path)
      .redirects(0)
      .headers({ ...inertia, referer: '/contas/1' })
      .loginAs(user)
      .json(body)

  const entryIn = (client: any, user: any, accountId: number, occurredOn: string) =>
    post(client, user, '/lancamentos', {
      accountId,
      type: 'deposit',
      amount: '10,00',
      occurredOn,
    })

  test('fechar trava os lançamentos do mês e reabrir destrava', async ({ client, assert }) => {
    pinToday('2026-03-05')
    const user = await createUser()
    const account = await createAccount(user)
    const entry = await createEntry(account, user, 'deposit', 10_00, '2026-01-10')

    await post(client, user, `/contas/${account.id}/fechar/2026-01`, { reportedBalance: '10,00' })
    assert.lengthOf(await MonthlyClosure.all(), 1)

    // Fechado: criar, editar e excluir no mês são recusados.
    const created = await entryIn(client, user, account.id, '2026-01-20')
    assert.match(String(created.flashMessage('errorsBag')?.occurredOn), /01\/2026 está fechado/)
    const edited = await client
      .put(`/lancamentos/${entry.id}`)
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
      .json({ type: 'deposit', amount: '99,00', occurredOn: '2026-01-10' })
    assert.match(String(edited.flashMessage('errorsBag')?.occurredOn), /fechado/)
    const deleted = await client
      .delete(`/lancamentos/${entry.id}`)
      .redirects(0)
      .headers(inertia)
      .loginAs(user)
    assert.match(String(deleted.flashMessage('errorsBag')?.occurredOn), /fechado/)
    assert.lengthOf(await Entry.all(), 1)
    const kept = await Entry.firstOrFail()
    assert.strictEqual(kept.amountCents, 10_00)

    // Reaberto: volta a aceitar.
    const reopen = await post(client, user, `/contas/${account.id}/reabrir/2026-01`)
    reopen.assertStatus(302)
    await entryIn(client, user, account.id, '2026-01-20')
    assert.lengthOf(await Entry.all(), 2)

    // Fechar de novo trava outra vez.
    await post(client, user, `/contas/${account.id}/fechar/2026-01`, { reportedBalance: '20,00' })
    const locked = await entryIn(client, user, account.id, '2026-01-25')
    assert.match(String(locked.flashMessage('errorsBag')?.occurredOn), /fechado/)
    assert.lengthOf(await Entry.all(), 2)
  })

  test('reabrir registra quem e quando, e leva junto os meses seguintes fechados (P01)', async ({
    client,
    assert,
  }) => {
    pinToday('2026-06-10')
    const user = await createUser()
    const account = await createAccount(user)
    for (const month of ['2026-01', '2026-02', '2026-03']) await closeMonth(account, user, month)

    const response = await post(client, user, `/contas/${account.id}/reabrir/2026-02`)

    response.assertStatus(302)
    assert.equal(response.header('location'), `/contas/${account.id}`)
    const rows = await MonthlyClosure.query().orderBy('month')
    assert.deepEqual(
      rows.map((row) => [row.month, row.reopenedAt !== null]),
      [
        ['2026-01', false],
        ['2026-02', true],
        ['2026-03', true],
      ]
    )
    for (const row of rows.slice(1)) {
      assert.equal(row.reopenedBy, user.id)
      assert.equal(row.reopenedAt!.toISODate(), '2026-06-10')
    }

    // Janeiro segue travado; fevereiro e março voltam a aceitar lançamentos.
    const jan = await entryIn(client, user, account.id, '2026-01-15')
    assert.isDefined(jan.flashMessage('errorsBag')?.occurredOn)
    await entryIn(client, user, account.id, '2026-02-15')
    await entryIn(client, user, account.id, '2026-03-15')
    assert.lengthOf(await Entry.all(), 2)
  })

  test('fechar de novo regrava os totais na mesma linha e limpa a reabertura (P12)', async ({
    client,
    assert,
  }) => {
    pinToday('2026-02-02')
    const user = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 100_00 })

    await post(client, user, `/contas/${account.id}/fechar/2026-01`, { reportedBalance: '100,00' })
    const first = await MonthlyClosure.firstOrFail()

    await post(client, user, `/contas/${account.id}/reabrir/2026-01`)
    await createEntry(account, user, 'yield', 7_50, '2026-01-30')

    // A conferência roda outra vez: o valor antigo já não fecha.
    const stale = await post(client, user, `/contas/${account.id}/fechar/2026-01`, {
      reportedBalance: '100,00',
    })
    assert.isDefined(stale.flashMessage('errorsBag')?.reportedBalance)
    const stillReopened = await MonthlyClosure.firstOrFail()
    assert.isNotNull(stillReopened.reopenedAt)

    pinToday('2026-02-03')
    await post(client, user, `/contas/${account.id}/fechar/2026-01`, { reportedBalance: '107,50' })

    const rows = await MonthlyClosure.all()
    assert.lengthOf(rows, 1)
    assert.equal(rows[0].id, first.id)
    assert.strictEqual(rows[0].yieldsCents, 7_50)
    assert.strictEqual(rows[0].reportedBalanceCents, 107_50)
    assert.equal(rows[0].closedAt.toISODate(), '2026-02-03')
    assert.isNull(rows[0].reopenedAt)
    assert.isNull(rows[0].reopenedBy)
  })

  test('mês que não está fechado e conta arquivada não reabrem', async ({ client, assert }) => {
    pinToday('2026-06-10')
    const user = await createUser()
    const account = await createAccount(user)
    await closeMonth(account, user, '2026-01')
    await closeMonth(account, user, '2026-03', true)

    const open = await post(client, user, `/contas/${account.id}/reabrir/2026-03`)
    assert.match(String(open.flashMessage('errorsBag')?.form), /03\/2026 não está fechado/)
    const never = await post(client, user, `/contas/${account.id}/reabrir/2026-05`)
    assert.match(String(never.flashMessage('errorsBag')?.form), /05\/2026 não está fechado/)

    const archived = await createAccount(user, { archivedAt: DateTime.now() })
    await closeMonth(archived, user, '2026-01')
    const blocked = await post(client, user, `/contas/${archived.id}/reabrir/2026-01`)
    assert.match(String(blocked.flashMessage('errorsBag')?.form), /arquivada/)
    const row = await MonthlyClosure.query().where('account_id', archived.id).firstOrFail()
    assert.isNull(row.reopenedAt)
  })
})

test.group('Fechamento: painel e detalhe da conta', (group) => {
  group.each.teardown(useRealClock)

  test('o painel lista só as contas ativas do casal com mês pendente', async ({
    client,
    assert,
  }) => {
    pinToday('2026-03-10')
    const user = await createUser()
    const other = await createUser()

    const pending = await createAccount(user, { name: 'Pendente' })
    const upToDate = await createAccount(user, { name: 'Em dia' })
    await closeMonth(upToDate, user, '2026-01')
    await closeMonth(upToDate, user, '2026-02')
    const behind = await createAccount(user, { name: 'Atrasada', trackingSince: '2026-01' })
    await closeMonth(behind, user, '2026-01')
    await createAccount(user, { name: 'Arquivada', archivedAt: DateTime.now() })
    await createAccount(other, { name: 'Do outro casal' })

    const response = await client.get('/').headers(inertia).loginAs(user)

    const list = response.body().props.pendingClosures
    assert.deepEqual(
      list.map((item: any) => [item.accountId, item.accountName, item.month]),
      [
        [pending.id, 'Pendente', '2026-01'],
        [behind.id, 'Atrasada', '2026-02'],
      ]
    )
  })

  test('sem pendências a lista vem vazia ("Tudo fechado")', async ({ client, assert }) => {
    pinToday('2026-01-15')
    const user = await createUser()
    await createAccount(user)

    const response = await client.get('/').headers(inertia).loginAs(user)
    assert.deepEqual(response.body().props.pendingClosures, [])
  })

  test('o detalhe da conta traz o mês pendente, o plano de reabertura e quem fechou', async ({
    client,
    assert,
  }) => {
    pinToday('2026-05-10')
    const user = await createUser()
    const account = await createAccount(user)
    await closeMonth(account, user, '2026-01')
    await closeMonth(account, user, '2026-02')
    await closeMonth(account, user, '2026-03', true)

    const response = await client.get(`/contas/${account.id}`).headers(inertia).loginAs(user)

    const { props } = response.body()
    assert.equal(props.pendingMonth, '2026-03')
    assert.deepEqual(props.reopenPlans, {
      '2026-01': ['2026-01', '2026-02'],
      '2026-02': ['2026-02'],
    })
    const march = props.closures.find((c: any) => c.month === '2026-03')
    assert.isFalse(march.active)
    assert.equal(march.reopenedBy, user.fullName ?? user.email)
    const january = props.closures.find((c: any) => c.month === '2026-01')
    assert.isTrue(january.active)
    assert.equal(january.closedBy, user.fullName ?? user.email)
  })
})
