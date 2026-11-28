/* eslint-disable @unicorn/no-await-expression-member -- nos testes, ler o registro e conferir um campo numa linha só é mais claro */
import { test } from '@japa/runner'
import { access, readdir, readFile, rm } from 'node:fs/promises'
import { DateTime } from 'luxon'
import sharp from 'sharp'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import RoomItemPhoto from '#models/room_item_photo'
import RoomItemQuote from '#models/room_item_quote'
import { photoFilePath, uploadsDir } from '#services/photo_storage'
import { UserFactory } from '#database/factories/user_factory'

async function coupleUser() {
  return UserFactory.with('couple').create()
}

async function makeRoom(coupleId: number, name = 'Cozinha', position = 0) {
  return Room.create({ coupleId, name, position })
}

async function makeItem(roomId: number, overrides: Partial<RoomItem> = {}) {
  return RoomItem.create({
    roomId,
    name: 'Geladeira',
    kind: 'product',
    priority: 'high',
    ...overrides,
  })
}

async function imageBuffer(width: number, height: number, format: 'png' | 'jpeg' | 'webp' = 'png') {
  const base = sharp({
    create: { width, height, channels: 3, background: { r: 120, g: 90, b: 200 } },
  })
  return format === 'png'
    ? base.png().toBuffer()
    : format === 'jpeg'
      ? base.jpeg().toBuffer()
      : base.webp().toBuffer()
}

async function exists(path: string) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

test.group('Cômodos | acesso', (group) => {
  group.each.teardown(async () => {
    await rm(uploadsDir(), { recursive: true, force: true })
  })

  test('visitante é mandado para o login em todas as rotas novas', async ({ client, assert }) => {
    const gets = ['/comodos/1', '/itens/1', '/fotos/1']
    for (const path of gets) {
      const response = await client.get(path).redirects(0)
      response.assertStatus(302)
      assert.equal(response.header('location'), '/entrar')
    }
    const writes: [string, string][] = [
      ['post', '/comodos'],
      ['patch', '/comodos/1'],
      ['post', '/comodos/1/mover'],
      ['delete', '/comodos/1'],
      ['post', '/comodos/1/itens'],
      ['patch', '/itens/1'],
      ['delete', '/itens/1'],
      ['post', '/itens/1/comprar'],
      ['post', '/itens/1/desfazer-compra'],
      ['post', '/itens/1/orcamentos'],
      ['post', '/itens/1/fotos'],
      ['patch', '/orcamentos/1'],
      ['delete', '/orcamentos/1'],
      ['delete', '/fotos/1'],
    ]
    for (const [method, path] of writes) {
      const response = await client[method as 'post'](path).redirects(0)
      response.assertStatus(302)
      assert.equal(response.header('location'), '/entrar', `${method} ${path}`)
    }
  })

  test('casal nunca vê nem altera cômodo, item, orçamento ou foto de outro', async ({
    client,
    assert,
  }) => {
    const owner = await coupleUser()
    const intruder = await coupleUser()
    const room = await makeRoom(owner.coupleId)
    const item = await makeItem(room.id)
    const quote = await RoomItemQuote.create({
      roomItemId: item.id,
      supplier: 'Loja A',
      amountCents: 100_00,
    })
    const photoBody = await imageBuffer(100, 100)
    await client
      .post(`/itens/${item.id}/fotos`)
      .file('photo', photoBody, { filename: 'a.png' })
      .loginAs(owner)
      .redirects(0)
    const photo = await RoomItemPhoto.firstOrFail()

    // leitura
    for (const path of [`/comodos/${room.id}`, `/itens/${item.id}`, `/fotos/${photo.id}`]) {
      const response = await client.get(path).loginAs(intruder).redirects(0)
      response.assertStatus(404)
    }

    // escrita
    const attempts: [string, string, Record<string, unknown>?][] = [
      ['patch', `/comodos/${room.id}`, { name: 'Invadido' }],
      ['post', `/comodos/${room.id}/mover`, { direction: 'up' }],
      ['delete', `/comodos/${room.id}`],
      ['post', `/comodos/${room.id}/itens`, { name: 'Intruso', kind: 'product', priority: 'low' }],
      ['patch', `/itens/${item.id}`, { name: 'Invadido', kind: 'product', priority: 'low' }],
      ['delete', `/itens/${item.id}`],
      ['post', `/itens/${item.id}/comprar`, {}],
      ['post', `/itens/${item.id}/desfazer-compra`, {}],
      ['post', `/itens/${item.id}/orcamentos`, { supplier: 'X', amount: '10,00' }],
      ['patch', `/orcamentos/${quote.id}`, { supplier: 'X', amount: '10,00' }],
      ['delete', `/orcamentos/${quote.id}`],
      ['delete', `/fotos/${photo.id}`],
    ]
    for (const [method, path, body] of attempts) {
      const request = client[method as 'post'](path).loginAs(intruder).redirects(0)
      const response = body ? await request.json(body) : await request
      response.assertStatus(404)
    }
    const upload = await client
      .post(`/itens/${item.id}/fotos`)
      .file('photo', photoBody, { filename: 'b.png' })
      .loginAs(intruder)
      .redirects(0)
    upload.assertStatus(404)

    // nada mudou
    const reloadedRoom = await Room.findOrFail(room.id)
    assert.equal(reloadedRoom.name, 'Cozinha')
    assert.equal((await RoomItem.findOrFail(item.id)).name, 'Geladeira')
    assert.lengthOf(await RoomItem.all(), 1)
    assert.equal((await RoomItemQuote.findOrFail(quote.id)).supplier, 'Loja A')
    assert.lengthOf(await RoomItemPhoto.all(), 1)
    assert.isTrue(await exists(photoFilePath(photo.path)))
  })

  test('lista só os cômodos do próprio casal', async ({ client, assert }) => {
    const mine = await coupleUser()
    const other = await coupleUser()
    await makeRoom(mine.coupleId, 'Sala')
    await makeRoom(other.coupleId, 'Quarto do outro casal')

    const response = await client.get('/comodos').withInertia().loginAs(mine)
    response.assertStatus(200)
    const names = response.inertiaProps.rooms.map((room: { name: string }) => room.name)
    assert.deepEqual(names, ['Sala'])
  })
})

test.group('Cômodos | CRUD de cômodo', () => {
  test('cria cômodos, um depois do outro', async ({ client, assert }) => {
    const user = await coupleUser()

    const first = await client
      .post('/comodos')
      .loginAs(user)
      .redirects(0)
      .json({ name: '  Cozinha  ' })
    first.assertStatus(302)
    await client.post('/comodos').loginAs(user).redirects(0).json({ name: 'Sala' })

    const rooms = await Room.query().orderBy('position')
    assert.deepEqual(
      rooms.map((room) => [room.name, room.position, room.coupleId]),
      [
        ['Cozinha', 0, user.coupleId],
        ['Sala', 1, user.coupleId],
      ]
    )
    assert.equal(first.header('location'), `/comodos/${rooms[0].id}`)
  })

  test('recusa nome vazio ou longo demais, em português', async ({ client, assert }) => {
    const user = await coupleUser()
    const empty = await client
      .post('/comodos')
      .loginAs(user)
      .redirects(0)
      .header('referer', '/comodos')
      .json({ name: '   ' })
    empty.assertStatus(302)
    assert.deepEqual(empty.flashMessage('inputErrorsBag'), { name: ['Preencha o campo nome.'] })

    const long = await client
      .post('/comodos')
      .loginAs(user)
      .redirects(0)
      .header('referer', '/comodos')
      .json({ name: 'x'.repeat(61) })
    assert.deepEqual(long.flashMessage('inputErrorsBag'), {
      name: ['O campo nome deve ter no máximo 60 caracteres.'],
    })
    assert.lengthOf(await Room.all(), 0)
  })

  test('renomeia', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    await client.patch(`/comodos/${room.id}`).loginAs(user).redirects(0).json({ name: 'Copa' })
    assert.equal((await Room.findOrFail(room.id)).name, 'Copa')
  })

  test('sobe e desce na lista, e nas pontas não muda nada', async ({ client, assert }) => {
    const user = await coupleUser()
    const a = await makeRoom(user.coupleId, 'A', 0)
    const b = await makeRoom(user.coupleId, 'B', 1)
    const c = await makeRoom(user.coupleId, 'C', 2)
    const order = async () =>
      (await Room.query().where('couple_id', user.coupleId).orderBy('position')).map(
        (room) => room.name
      )

    await client.post(`/comodos/${c.id}/mover`).loginAs(user).redirects(0).json({ direction: 'up' })
    assert.deepEqual(await order(), ['A', 'C', 'B'])

    await client.post(`/comodos/${a.id}/mover`).loginAs(user).redirects(0).json({ direction: 'up' })
    assert.deepEqual(await order(), ['A', 'C', 'B'])

    await client
      .post(`/comodos/${a.id}/mover`)
      .loginAs(user)
      .redirects(0)
      .json({ direction: 'down' })
    assert.deepEqual(await order(), ['C', 'A', 'B'])

    const bad = await client
      .post(`/comodos/${b.id}/mover`)
      .loginAs(user)
      .redirects(0)
      .json({ direction: 'sideways' })
    bad.assertStatus(400)
  })

  test('a lista mostra o progresso por cômodo e o geral', async ({ client }) => {
    const user = await coupleUser()
    const kitchen = await makeRoom(user.coupleId, 'Cozinha', 0)
    await makeRoom(user.coupleId, 'Sala', 1)
    await makeItem(kitchen.id)
    await makeItem(kitchen.id, { purchasedAt: DateTime.now() })
    await makeItem(kitchen.id)

    const response = await client.get('/comodos').withInertia().loginAs(user)
    response.assertInertiaPropsContains({
      overall: { total: 3, purchased: 1, percent: 33 },
      rooms: [
        { name: 'Cozinha', total: 3, purchased: 1, percent: 33 },
        { name: 'Sala', total: 0, purchased: 0, percent: 0 },
      ],
    })
  })
})

test.group('Cômodos | itens e orçamentos', () => {
  test('cria o item e abre a tela dele', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)

    const response = await client
      .post(`/comodos/${room.id}/itens`)
      .loginAs(user)
      .redirects(0)
      .json({
        name: 'Geladeira',
        kind: 'product',
        priority: 'high',
        productUrl: 'https://loja.test/geladeira',
        amount: '3.499,90',
      })
    response.assertStatus(302)

    const item = await RoomItem.firstOrFail()
    assert.equal(response.header('location'), `/itens/${item.id}`)
    assert.equal(item.roomId, room.id)
    assert.equal(item.amountCents, 349990)
    assert.equal(item.productUrl, 'https://loja.test/geladeira')
    assert.isNull(item.purchasedAt)
  })

  test('valor e link são opcionais', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    await client
      .post(`/comodos/${room.id}/itens`)
      .loginAs(user)
      .redirects(0)
      .json({ name: 'Pintura', kind: 'service', priority: 'low' })
    const item = await RoomItem.firstOrFail()
    assert.isNull(item.amountCents)
    assert.isNull(item.productUrl)
    assert.equal(item.kind, 'service')
  })

  test('valida tipo, prioridade, link e valor, em português', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const response = await client
      .post(`/comodos/${room.id}/itens`)
      .loginAs(user)
      .redirects(0)
      .header('referer', `/comodos/${room.id}`)
      .json({
        name: '',
        kind: 'outro',
        priority: 'urgente',
        productUrl: 'javascript:alert(1)',
        amount: '12.50',
      })
    const errors = response.flashMessage('inputErrorsBag') as Record<string, string[]>
    assert.deepEqual(Object.keys(errors).sort(), [
      'amount',
      'kind',
      'name',
      'priority',
      'productUrl',
    ])
    assert.equal(errors.amount[0], 'Informe um valor em reais, como 1.299,90.')
    assert.equal(
      errors.productUrl[0],
      'Informe um link completo, começando com http:// ou https://.'
    )
    assert.lengthOf(await RoomItem.all(), 0)
  })

  test('recusa valor zero ou negativo', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    for (const amount of ['0', '0,00', '-5,00']) {
      const response = await client
        .post(`/comodos/${room.id}/itens`)
        .loginAs(user)
        .redirects(0)
        .header('referer', `/comodos/${room.id}`)
        .json({ name: 'X', kind: 'product', priority: 'low', amount })
      const errors = response.flashMessage('inputErrorsBag') as Record<string, string[]>
      assert.exists(errors?.amount, `valor ${amount}`)
    }
    assert.lengthOf(await RoomItem.all(), 0)
  })

  test('edita e exclui o item', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id, { amountCents: 100_00 })

    await client
      .patch(`/itens/${item.id}`)
      .loginAs(user)
      .redirects(0)
      .json({ name: 'Fogão', kind: 'product', priority: 'medium', amount: null })
    const edited = await RoomItem.findOrFail(item.id)
    assert.equal(edited.name, 'Fogão')
    assert.equal(edited.priority, 'medium')
    assert.isNull(edited.amountCents)

    const del = await client.delete(`/itens/${item.id}`).loginAs(user).redirects(0)
    assert.equal(del.header('location'), `/comodos/${room.id}`)
    assert.lengthOf(await RoomItem.all(), 0)
  })

  test('orçamentos: cria, edita, exclui e destaca o menor', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id)

    for (const [supplier, amount] of [
      ['Loja A', '3.200,00'],
      ['Loja B', '2.899,90'],
    ]) {
      await client
        .post(`/itens/${item.id}/orcamentos`)
        .loginAs(user)
        .redirects(0)
        .json({ supplier, amount, url: 'https://loja.test/x', note: 'frete grátis' })
    }
    const quotes = await RoomItemQuote.query().orderBy('id')
    assert.deepEqual(
      quotes.map((quote) => [quote.supplier, quote.amountCents]),
      [
        ['Loja A', 320000],
        ['Loja B', 289990],
      ]
    )

    const page = await client.get(`/itens/${item.id}`).withInertia().loginAs(user)
    page.assertInertiaPropsContains({ lowestQuoteCents: 289990 })
    const shown = page.inertiaProps.quotes as { supplier: string; isLowest: boolean }[]
    assert.deepEqual(
      shown.map((quote) => [quote.supplier, quote.isLowest]),
      [
        ['Loja A', false],
        ['Loja B', true],
      ]
    )

    await client
      .patch(`/orcamentos/${quotes[0].id}`)
      .loginAs(user)
      .redirects(0)
      .json({ supplier: 'Loja A', amount: '2.500,00' })
    assert.equal((await RoomItemQuote.findOrFail(quotes[0].id)).amountCents, 250000)
    assert.isNull((await RoomItemQuote.findOrFail(quotes[0].id)).url)

    await client.delete(`/orcamentos/${quotes[1].id}`).loginAs(user).redirects(0)
    assert.lengthOf(await RoomItemQuote.all(), 1)
  })

  test('comprar com orçamento: guarda a escolha e o valor pago é o dele', async ({
    client,
    assert,
  }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id, { amountCents: 4000_00 })
    const quote = await RoomItemQuote.create({
      roomItemId: item.id,
      supplier: 'Loja B',
      amountCents: 2899_90,
    })

    await client
      .post(`/itens/${item.id}/comprar`)
      .loginAs(user)
      .redirects(0)
      .json({ quoteId: quote.id })

    const bought = await RoomItem.findOrFail(item.id)
    assert.isNotNull(bought.purchasedAt)
    assert.equal(bought.chosenQuoteId, quote.id)

    const page = await client.get(`/itens/${item.id}`).withInertia().loginAs(user)
    page.assertInertiaPropsContains({ item: { purchased: true, paidCents: 2899_90 } })
    assert.isTrue((page.inertiaProps.quotes as { isChosen: boolean }[])[0].isChosen)

    await client.post(`/itens/${item.id}/desfazer-compra`).loginAs(user).redirects(0).json({})
    const undone = await RoomItem.findOrFail(item.id)
    assert.isNull(undone.purchasedAt)
    assert.isNull(undone.chosenQuoteId)
  })

  test('comprar sem orçamento usa o valor do item', async ({ client }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id, { amountCents: 4000_00 })

    await client.post(`/itens/${item.id}/comprar`).loginAs(user).redirects(0).json({})
    const page = await client.get(`/itens/${item.id}`).withInertia().loginAs(user)
    page.assertInertiaPropsContains({ item: { purchased: true, paidCents: 4000_00 } })
  })

  test('não deixa fechar com orçamento de outro item', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id)
    const other = await makeItem(room.id, { name: 'Fogão' })
    const foreignQuote = await RoomItemQuote.create({
      roomItemId: other.id,
      supplier: 'Loja',
      amountCents: 10_00,
    })

    const response = await client
      .post(`/itens/${item.id}/comprar`)
      .loginAs(user)
      .redirects(0)
      .json({ quoteId: foreignQuote.id })
    response.assertStatus(302)
    assert.isNull((await RoomItem.findOrFail(item.id)).purchasedAt)
  })

  test('excluir o orçamento fechado mantém o item comprado, sem escolha', async ({
    client,
    assert,
  }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id, { amountCents: 500_00 })
    const quote = await RoomItemQuote.create({
      roomItemId: item.id,
      supplier: 'Loja',
      amountCents: 400_00,
    })
    await client
      .post(`/itens/${item.id}/comprar`)
      .loginAs(user)
      .redirects(0)
      .json({ quoteId: quote.id })

    await client.delete(`/orcamentos/${quote.id}`).loginAs(user).redirects(0)
    const reloaded = await RoomItem.findOrFail(item.id)
    assert.isNotNull(reloaded.purchasedAt)
    assert.isNull(reloaded.chosenQuoteId)
  })

  test('a tela do cômodo traz os itens, o progresso e a primeira foto', async ({ client }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    const item = await makeItem(room.id, { amountCents: 100_00 })
    await makeItem(room.id, { name: 'Fogão', priority: 'low' })
    await RoomItemQuote.create({ roomItemId: item.id, supplier: 'A', amountCents: 90_00 })

    const response = await client.get(`/comodos/${room.id}`).withInertia().loginAs(user)
    response.assertStatus(200)
    response.assertInertiaPropsContains({
      room: { id: room.id, name: 'Cozinha' },
      progress: { total: 2, purchased: 0, percent: 0 },
      items: [
        { name: 'Geladeira', priority: 'high', lowestQuoteCents: 90_00, quotesCount: 1 },
        { name: 'Fogão', priority: 'low', lowestQuoteCents: null, quotesCount: 0 },
      ],
    })
  })
})

test.group('Cômodos | fotos', (group) => {
  group.each.teardown(async () => {
    await rm(uploadsDir(), { recursive: true, force: true })
  })

  async function upload(
    client: import('@japa/api-client').ApiClient,
    user: import('#models/user').default,
    itemId: number,
    body: Buffer,
    filename = 'foto.png'
  ) {
    return client
      .post(`/itens/${itemId}/fotos`)
      .file('photo', body, { filename })
      .loginAs(user)
      .redirects(0)
      .header('referer', `/itens/${itemId}`)
  }

  test('guarda a foto fora de public/ e serve só pela rota autenticada', async ({
    client,
    assert,
  }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)

    const response = await upload(client, user, item.id, await imageBuffer(400, 300))
    response.assertStatus(302)

    const photo = await RoomItemPhoto.firstOrFail()
    assert.equal(photo.roomItemId, item.id)
    assert.match(photo.path, /^[0-9a-f-]{36}\.png$/)
    assert.isTrue(await exists(photoFilePath(photo.path)))
    assert.notInclude(photoFilePath(photo.path), 'public')

    const served = await client.get(`/fotos/${photo.id}`).loginAs(user)
    served.assertStatus(200)
    assert.equal(served.header('content-type'), 'image/png')

    const anonymous = await client.get(`/fotos/${photo.id}`).redirects(0)
    anonymous.assertStatus(302)
  })

  test('reduz para no máximo 1600 px no lado maior, mantendo a proporção', async ({
    client,
    assert,
  }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)

    await upload(client, user, item.id, await imageBuffer(3200, 2400, 'jpeg'), 'grande.jpg')
    const photo = await RoomItemPhoto.firstOrFail()
    const meta = await sharp(await readFile(photoFilePath(photo.path))).metadata()
    assert.equal(meta.format, 'jpeg')
    assert.equal(meta.width, 1600)
    assert.equal(meta.height, 1200)
  })

  test('não aumenta foto pequena e aceita WebP', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)

    await upload(client, user, item.id, await imageBuffer(300, 200, 'webp'), 'p.webp')
    const photo = await RoomItemPhoto.firstOrFail()
    const meta = await sharp(await readFile(photoFilePath(photo.path))).metadata()
    assert.equal(meta.format, 'webp')
    assert.equal(meta.width, 300)
    assert.equal(meta.height, 200)
  })

  test('aceita até 3 fotos; a 4ª é recusada', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)
    const body = await imageBuffer(100, 100)

    for (let index = 0; index < 3; index++) {
      const response = await upload(client, user, item.id, body)
      assert.isUndefined(response.flashMessage('errorsBag'))
    }
    const fourth = await upload(client, user, item.id, body)
    assert.deepEqual(fourth.flashMessage('errorsBag'), {
      photo: 'Cada item aceita no máximo 3 fotos.',
    })
    assert.lengthOf(await RoomItemPhoto.all(), 3)
    assert.lengthOf(await readdir(uploadsDir()), 3)
  })

  test('recusa arquivo maior que 5 MB', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)

    // PNG válido de ~6 MB: ruído aleatório não comprime.
    const noise = Buffer.alloc(1500 * 1500 * 3)
    for (let index = 0; index < noise.length; index++)
      noise[index] = Math.floor(Math.random() * 256)
    const big = await sharp(noise, { raw: { width: 1500, height: 1500, channels: 3 } })
      .png({ compressionLevel: 0 })
      .toBuffer()
    assert.isAbove(big.length, 5 * 1024 * 1024)

    const response = await upload(client, user, item.id, big)
    assert.deepEqual(response.flashMessage('errorsBag'), {
      photo: 'A foto deve ter no máximo 5 MB.',
    })
    assert.lengthOf(await RoomItemPhoto.all(), 0)
  })

  test('recusa formato que não é JPG, PNG ou WebP', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)

    const gif = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#fff' },
    })
      .gif()
      .toBuffer()
    const byExtension = await upload(client, user, item.id, gif, 'animacao.gif')
    assert.deepEqual(byExtension.flashMessage('errorsBag'), {
      photo: 'Envie uma foto em JPG, PNG ou WebP.',
    })

    // extensão mentirosa: o conteúdo é que vale
    const disguised = await upload(client, user, item.id, Buffer.from('não sou imagem'), 'x.png')
    assert.exists(disguised.flashMessage('errorsBag')?.photo)

    assert.lengthOf(await RoomItemPhoto.all(), 0)
  })

  test('sem arquivo, pede para escolher uma foto', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)
    const response = await client
      .post(`/itens/${item.id}/fotos`)
      .loginAs(user)
      .redirects(0)
      .header('referer', `/itens/${item.id}`)
      .json({})
    assert.deepEqual(response.flashMessage('errorsBag'), { photo: 'Escolha uma foto para enviar.' })
  })

  test('excluir a foto apaga o registro e o arquivo', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)
    await upload(client, user, item.id, await imageBuffer(50, 50))
    const photo = await RoomItemPhoto.firstOrFail()
    const file = photoFilePath(photo.path)
    assert.isTrue(await exists(file))

    await client.delete(`/fotos/${photo.id}`).loginAs(user).redirects(0)
    assert.lengthOf(await RoomItemPhoto.all(), 0)
    assert.isFalse(await exists(file))
  })

  test('foto cujo arquivo sumiu dá 404', async ({ client }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)
    const photo = await RoomItemPhoto.create({
      roomItemId: item.id,
      path: 'nao-existe.png',
      position: 0,
    })
    const response = await client.get(`/fotos/${photo.id}`).loginAs(user)
    response.assertStatus(404)
  })
})

test.group('Cômodos | exclusão em cascata (D30)', (group) => {
  group.each.teardown(async () => {
    await rm(uploadsDir(), { recursive: true, force: true })
  })

  test('excluir o cômodo apaga itens, orçamentos, fotos e arquivos, só dele', async ({
    client,
    assert,
  }) => {
    const user = await coupleUser()
    const doomed = await makeRoom(user.coupleId, 'Cozinha', 0)
    const kept = await makeRoom(user.coupleId, 'Sala', 1)

    const doomedItems = [await makeItem(doomed.id), await makeItem(doomed.id, { name: 'Fogão' })]
    const keptItem = await makeItem(kept.id, { name: 'Sofá' })
    await RoomItemQuote.create({
      roomItemId: doomedItems[0].id,
      supplier: 'A',
      amountCents: 10_00,
    })
    await RoomItemQuote.create({ roomItemId: keptItem.id, supplier: 'B', amountCents: 20_00 })

    const body = await imageBuffer(60, 60)
    for (const item of [doomedItems[0], doomedItems[1], keptItem]) {
      await client
        .post(`/itens/${item.id}/fotos`)
        .file('photo', body, { filename: 'f.png' })
        .loginAs(user)
        .redirects(0)
    }
    const photos = await RoomItemPhoto.query().orderBy('id')
    assert.lengthOf(photos, 3)
    const [doomedFile1, doomedFile2, keptFile] = photos.map((photo) => photoFilePath(photo.path))
    for (const file of [doomedFile1, doomedFile2, keptFile]) assert.isTrue(await exists(file))

    const response = await client.delete(`/comodos/${doomed.id}`).loginAs(user).redirects(0)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/comodos')

    assert.isNull(await Room.find(doomed.id))
    assert.deepEqual(
      (await RoomItem.all()).map((item) => item.name),
      ['Sofá']
    )
    assert.deepEqual(
      (await RoomItemQuote.all()).map((quote) => quote.supplier),
      ['B']
    )
    assert.lengthOf(await RoomItemPhoto.all(), 1)
    assert.isFalse(await exists(doomedFile1))
    assert.isFalse(await exists(doomedFile2))
    assert.isTrue(await exists(keptFile))
    assert.isNotNull(await Room.find(kept.id))
  })

  test('excluir o item apaga orçamentos, fotos e arquivos dele', async ({ client, assert }) => {
    const user = await coupleUser()
    const item = await makeItem((await makeRoom(user.coupleId)).id)
    await RoomItemQuote.create({ roomItemId: item.id, supplier: 'A', amountCents: 10_00 })
    await client
      .post(`/itens/${item.id}/fotos`)
      .file('photo', await imageBuffer(60, 60), { filename: 'f.png' })
      .loginAs(user)
      .redirects(0)
    const file = photoFilePath((await RoomItemPhoto.firstOrFail()).path)

    await client.delete(`/itens/${item.id}`).loginAs(user).redirects(0)
    assert.lengthOf(await RoomItemQuote.all(), 0)
    assert.lengthOf(await RoomItemPhoto.all(), 0)
    assert.isFalse(await exists(file))
  })

  test('cômodo vazio também pode ser excluído', async ({ client, assert }) => {
    const user = await coupleUser()
    const room = await makeRoom(user.coupleId)
    await client.delete(`/comodos/${room.id}`).loginAs(user).redirects(0)
    assert.lengthOf(await Room.all(), 0)
  })
})
