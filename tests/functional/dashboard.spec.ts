import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import type User from '#models/user'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'
import { thisMonth } from '#utils/goal_queries'
import { addMonths } from '#utils/year_month'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }

/** Props da página Inertia de `path`, vistas por `user`. */
async function propsOf(client: ApiClient, path: string, user: User) {
  const response = await client.get(path).headers(inertia).loginAs(user)
  response.assertStatus(200)
  return response.body().props
}

test.group('Painel e Evolução: acesso', () => {
  test('visitante é mandado ao login', async ({ client, assert }) => {
    // O painel é a porta de entrada: visitante cai nas boas-vindas; o resto vai ao login.
    for (const [path, destination] of [
      ['/', '/boas-vindas'],
      ['/evolucao', '/entrar'],
    ]) {
      const response = await client.get(path).redirects(0)
      assert.equal(response.status(), 302, path)
      assert.equal(response.header('location'), destination, path)
    }
  })
})

test.group('Painel: dados reais', () => {
  test('total guardado soma só as contas ativas do próprio casal', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const picpay = await createAccount(user, { openingBalanceCents: 1_000_00 })
    await createEntry(picpay, user, 'deposit', 500_00)
    await createEntry(picpay, user, 'withdrawal', 100_00)
    await createAccount(user, { openingBalanceCents: 250_00 })
    await createAccount(user, { openingBalanceCents: 0, archivedAt: DateTime.now() })
    const foreign = await createAccount(other, { openingBalanceCents: 9_999_00 })
    await createEntry(foreign, other, 'deposit', 1_00)

    const response = await client.get('/').headers(inertia).loginAs(user)
    response.assertStatus(200)
    const { props } = response.body()
    assert.equal(props.totalCents, 1_650_00)
    assert.lengthOf(props.accounts, 2)
    assert.lengthOf(props.recentEntries, 2)
  })

  test('casal novo recebe tudo vazio', async ({ client, assert }) => {
    const user = await createUser()
    const props = await propsOf(client, '/', user)
    assert.equal(props.totalCents, 0)
    assert.deepEqual(props.accounts, [])
    assert.deepEqual(props.pendingClosures, [])
    assert.isFalse(props.rooms.hasRooms)
    assert.deepEqual(props.rooms.pendingHigh, [])
  })

  test('pendências listam só mês a fechar de contas do casal', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const since = addMonths(thisMonth(), -3)
    const mine = await createAccount(user, { trackingSince: since })
    await createAccount(other, { trackingSince: since })

    const props = await propsOf(client, '/', user)
    assert.lengthOf(props.pendingClosures, 1)
    assert.equal(props.pendingClosures[0].accountId, mine.id)
    assert.equal(props.pendingClosures[0].month, since)
  })

  test('cômodos: progresso geral e até 3 itens de prioridade alta, só do casal', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const other = await createUser()
    const kitchen = await Room.create({ coupleId: user.coupleId, name: 'Cozinha', position: 0 })
    const living = await Room.create({ coupleId: user.coupleId, name: 'Sala', position: 1 })
    const foreignRoom = await Room.create({ coupleId: other.coupleId, name: 'Alheio', position: 0 })
    await RoomItem.create({
      roomId: foreignRoom.id,
      name: 'Alheio',
      kind: 'product',
      priority: 'high',
    })

    const item = (roomId: number, name: string, priority: 'high' | 'low', purchased = false) =>
      RoomItem.create({
        roomId,
        name,
        kind: 'product',
        priority,
        purchasedAt: purchased ? DateTime.now() : null,
      })
    await item(kitchen.id, 'Geladeira', 'high')
    await item(kitchen.id, 'Fogão', 'high', true)
    await item(kitchen.id, 'Micro-ondas', 'low')
    await item(living.id, 'Sofá', 'high')
    await item(living.id, 'Rack', 'high')
    await item(living.id, 'Tapete', 'high')

    const props = await propsOf(client, '/', user)
    assert.isTrue(props.rooms.hasRooms)
    assert.deepEqual(props.rooms.progress, { total: 6, purchased: 1, percent: 17 })
    assert.deepEqual(
      props.rooms.pendingHigh.map((i: { name: string }) => i.name),
      ['Geladeira', 'Sofá', 'Rack']
    )
    assert.notInclude(JSON.stringify(props.rooms), 'Alheio')
  })
})

test.group('Evolução: dados reais', () => {
  test('histórico sai dos lançamentos e marca meses conferidos', async ({ client, assert }) => {
    const user = await createUser()
    const current = thisMonth()
    const since = addMonths(current, -2)
    const account = await createAccount(user, { trackingSince: since, openingBalanceCents: 100_00 })
    await createEntry(account, user, 'deposit', 50_00, `${since}-10`)
    await createEntry(account, user, 'yield', 5_00, `${addMonths(since, 1)}-20`)
    await closeMonth(account, user, since)

    const props = await propsOf(client, '/evolucao', user)
    assert.isTrue(props.hasAccounts)
    assert.deepEqual(
      props.history.map((m: { month: string; totalCents: number; reconciled: boolean }) => [
        m.month,
        m.totalCents,
        m.reconciled,
      ]),
      [
        [since, 150_00, true],
        [addMonths(since, 1), 155_00, false],
        [current, 155_00, false],
      ]
    )
    assert.lengthOf(props.entries, 2)
  })

  test('nunca mostra contas, lançamentos ou meses de outro casal', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    const foreign = await createAccount(other, { openingBalanceCents: 777_00 })
    await createEntry(foreign, other, 'deposit', 123_00, `${thisMonth()}-01`, 'segredo')

    const empty = await propsOf(client, '/evolucao', user)
    assert.isFalse(empty.hasAccounts)
    assert.deepEqual(empty.history, [])
    assert.deepEqual(empty.entries, [])

    await createAccount(user)
    const props = await propsOf(client, '/evolucao', user)
    assert.notInclude(JSON.stringify(props), 'segredo')
    assert.isTrue(props.history.every((m: { totalCents: number }) => m.totalCents === 0))
  })

  test('conta arquivada sai do histórico', async ({ client, assert }) => {
    const user = await createUser()
    await createAccount(user, { openingBalanceCents: 500_00, archivedAt: DateTime.now() })
    const props = await propsOf(client, '/evolucao', user)
    assert.isFalse(props.hasAccounts)
    assert.deepEqual(props.history, [])
  })
})
