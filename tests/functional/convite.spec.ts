import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import CoupleInvite from '#models/couple_invite'
import User from '#models/user'
import { UserFactory } from '#database/factories/user_factory'
import { generateToken, hashToken, INVITE_TTL_SECONDS } from '#services/couple_invite'

const joinBody = {
  fullName: 'Joana Souza',
  email: 'joana@nossolar.test',
  password: 'nossolar123',
}

/** Casal com uma pessoa (quem convida) e um convite com token conhecido. */
async function setup(options: { expiresInSeconds?: number; usedAt?: DateTime } = {}) {
  const inviter = await UserFactory.merge({ fullName: 'Pedro Antunes' }).with('couple').create()
  const token = generateToken()
  const invite = await CoupleInvite.create({
    coupleId: inviter.coupleId,
    tokenHash: hashToken(token),
    createdBy: inviter.id,
    expiresAt: DateTime.now().plus({ seconds: options.expiresInSeconds ?? INVITE_TTL_SECONDS }),
    usedAt: options.usedAt ?? null,
    usedBy: options.usedAt ? inviter.id : null,
  })
  return { inviter, token, invite }
}

test.group('Convidar (/convite)', () => {
  test('visitante não abre a tela', async ({ client, assert }) => {
    const response = await client.get('/convite').redirects(0)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/entrar')
  })

  test('gera um convite com QR e 2 minutos de validade', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()

    const response = await client.get('/convite').header('x-inertia', 'true').loginAs(user)
    const { component, props } = response.body()

    assert.equal(component, 'convite')
    assert.isFalse(props.full)
    assert.include(props.qrSvg, '<svg')
    assert.equal(props.expiresInSeconds, INVITE_TTL_SECONDS)

    const invites = await CoupleInvite.all()
    assert.lengthOf(invites, 1)
    assert.equal(invites[0].coupleId, user.coupleId)
    assert.equal(invites[0].createdBy, user.id)
    assert.isNull(invites[0].usedAt)
    const lifetime = invites[0].expiresAt.diffNow('seconds').seconds
    assert.closeTo(lifetime, INVITE_TTL_SECONDS, 5)
  })

  test('o banco guarda só o hash do token, nunca o token', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()
    const response = await client.get('/convite').header('x-inertia', 'true').loginAs(user)

    const rows = await db.from('couple_invites').select('*')
    assert.lengthOf(rows, 1)
    assert.match(rows[0].token_hash, /^[0-9a-f]{64}$/, 'SHA-256 em hexadecimal')

    // O token puro nunca é gravado: nem no banco, nem na resposta (só dentro do QR).
    const { props } = response.body()
    assert.notInclude(JSON.stringify(rows), 'convite/')
    assert.notProperty(props, 'token')
    assert.notProperty(props, 'inviteUrl')
  })

  test('gerar outro invalida o anterior', async ({ client, assert }) => {
    const { inviter, token } = await setup()

    const before = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    assert.equal(before.body().props.state, 'ready')

    await client.get('/convite').header('x-inertia', 'true').loginAs(inviter)

    const after = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    assert.equal(after.body().props.state, 'refused')
    assert.equal(after.body().props.reason, 'expired')

    // O convite novo continua aberto: só um convite vale por vez.
    const invites = await CoupleInvite.all()
    const open = invites.filter((invite) => invite.expiresAt > DateTime.now())
    assert.lengthOf(open, 1)
  })

  test('com o casal completo mostra isso, sem gerar convite', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()
    await UserFactory.merge({ coupleId: user.coupleId }).create()

    const response = await client.get('/convite').header('x-inertia', 'true').loginAs(user)
    assert.deepEqual(response.body().props.full, true)
    assert.notProperty(response.body().props, 'qrSvg')
    assert.lengthOf(await CoupleInvite.all(), 0)
  })

  test('cada casal só mexe nos seus convites', async ({ client, assert }) => {
    const mine = await setup()
    const other = await UserFactory.with('couple').create()

    await client.get('/convite').header('x-inertia', 'true').loginAs(other)

    // O convite do outro casal continua valendo...
    const response = await client.get(`/convite/${mine.token}`).header('x-inertia', 'true')
    assert.equal(response.body().props.state, 'ready')
    // ...e o convite novo é do casal de quem abriu a tela.
    const created = await CoupleInvite.query().whereNot('id', mine.invite.id).firstOrFail()
    assert.equal(created.coupleId, other.coupleId)
  })
})

test.group('Entrada pelo convite (/convite/:token)', () => {
  test('convite válido mostra o cadastro com o nome de quem convidou', async ({
    client,
    assert,
  }) => {
    const { token } = await setup()

    const response = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    const { component, props } = response.body()

    assert.equal(component, 'convite_entrada')
    assert.equal(props.state, 'ready')
    assert.equal(props.inviterName, 'Pedro Antunes')
    assert.equal(props.token, token)
  })

  test('convite válido: cria o usuário no casal, consome o convite e já entra', async ({
    client,
    assert,
  }) => {
    const { inviter, token, invite } = await setup()

    const response = await client.post(`/convite/${token}`).redirects(0).json(joinBody)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/')

    const joined = await User.findByOrFail('email', joinBody.email)
    assert.equal(joined.coupleId, inviter.coupleId)
    assert.equal(joined.fullName, 'Joana Souza')
    assert.notEqual(joined.password, joinBody.password)
    response.assertSession('auth_web', joined.id)

    await invite.refresh()
    assert.isNotNull(invite.usedAt)
    assert.equal(invite.usedBy, joined.id)
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 2)
  })

  test('depois de entrar, o casal tem 2 pessoas e não aceita mais convite', async ({
    client,
    assert,
  }) => {
    const { inviter, token } = await setup()
    await client.post(`/convite/${token}`).redirects(0).json(joinBody)

    // Mesmo um convite novo e válido, pedido por força bruta no banco, é recusado.
    const second = generateToken()
    await CoupleInvite.create({
      coupleId: inviter.coupleId,
      tokenHash: hashToken(second),
      createdBy: inviter.id,
      expiresAt: DateTime.now().plus({ seconds: 60 }),
    })
    const response = await client.get(`/convite/${second}`).header('x-inertia', 'true')
    assert.equal(response.body().props.state, 'refused')
    assert.equal(response.body().props.reason, 'couple_full')

    const post = await client
      .post(`/convite/${second}`)
      .redirects(0)
      .json({ ...joinBody, email: 'terceira@nossolar.test' })
    post.assertStatus(302)
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 2)
  })

  test('expirado é recusado, com mensagem clara', async ({ client, assert }) => {
    const { inviter, token } = await setup({ expiresInSeconds: -1 })

    const response = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    const { props } = response.body()
    assert.equal(props.state, 'refused')
    assert.equal(props.reason, 'expired')
    assert.include(props.message, 'expirou')

    const post = await client.post(`/convite/${token}`).redirects(0).json(joinBody)
    post.assertStatus(302)
    post.assertSessionMissing('auth_web')
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 1)
    assert.lengthOf(await User.all(), 1)
  })

  test('convite reutilizado é recusado', async ({ client, assert }) => {
    const { inviter, token } = await setup()
    const first = await client.post(`/convite/${token}`).redirects(0).json(joinBody)
    first.assertSession('auth_web')

    // Outra pessoa (sem sessão) tenta o mesmo QR.
    const response = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    const { props } = response.body()
    assert.equal(props.state, 'refused')
    assert.equal(props.reason, 'used')
    assert.include(props.message, 'já foi usado')

    const again = await client
      .post(`/convite/${token}`)
      .redirects(0)
      .json({ ...joinBody, email: 'outra@nossolar.test' })
    again.assertSessionMissing('auth_web')
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 2)
    assert.lengthOf(await User.all(), 2)
  })

  test('convite marcado como usado no banco é recusado', async ({ client, assert }) => {
    const { token } = await setup({ usedAt: DateTime.now().minus({ seconds: 30 }) })
    const response = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    assert.equal(response.body().props.reason, 'used')
  })

  test('convite de casal cheio é recusado', async ({ client, assert }) => {
    const { inviter, token } = await setup()
    await UserFactory.merge({ coupleId: inviter.coupleId }).create()

    const response = await client.get(`/convite/${token}`).header('x-inertia', 'true')
    const { props } = response.body()
    assert.equal(props.state, 'refused')
    assert.equal(props.reason, 'couple_full')
    assert.include(props.message, 'duas pessoas')

    const post = await client.post(`/convite/${token}`).redirects(0).json(joinBody)
    post.assertSessionMissing('auth_web')
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 2)
    assert.lengthOf(await User.all(), 2)
  })

  test('token inexistente é recusado', async ({ client, assert }) => {
    await setup()

    const response = await client.get('/convite/token-que-nao-existe').header('x-inertia', 'true')
    const { props } = response.body()
    assert.equal(props.state, 'refused')
    assert.equal(props.reason, 'unknown')
    assert.include(props.message, 'não existe')

    const post = await client.post('/convite/token-que-nao-existe').redirects(0).json(joinBody)
    post.assertSessionMissing('auth_web')
    assert.lengthOf(await User.all(), 1)
  })

  test('duas abas com o mesmo token: só uma entra', async ({ client, assert }) => {
    const { inviter, token, invite } = await setup()

    const [a, b] = await Promise.all([
      client.post(`/convite/${token}`).redirects(0).json(joinBody),
      client
        .post(`/convite/${token}`)
        .redirects(0)
        .json({ ...joinBody, email: 'outra@nossolar.test' }),
    ])

    const entered = [a, b].filter((response) => response.header('location') === '/')
    const refused = [a, b].filter((response) => response.header('location') === `/convite/${token}`)
    assert.lengthOf(entered, 1)
    assert.lengthOf(refused, 1)
    assert.lengthOf(await User.query().where('couple_id', inviter.coupleId), 2)
    assert.lengthOf(await User.all(), 2)
    await invite.refresh()
    assert.isNotNull(invite.usedAt)
  })

  test('dados inválidos não consomem o convite', async ({ client, assert }) => {
    const { token, invite } = await setup()

    const response = await client
      .post(`/convite/${token}`)
      .redirects(0)
      .header('x-inertia', 'true')
      .header('referer', `/convite/${token}`)
      .json({ fullName: '', email: 'nao-e-email', password: 'curta' })

    response.assertStatus(302)
    assert.deepEqual(response.flashMessage('inputErrorsBag'), {
      fullName: ['Preencha o campo nome.'],
      email: ['Informe um e-mail válido.'],
      password: ['O campo senha deve ter pelo menos 8 caracteres.'],
    })
    await invite.refresh()
    assert.isNull(invite.usedAt)
    assert.lengthOf(await User.all(), 1)
  })

  test('e-mail já cadastrado não consome o convite', async ({ client, assert }) => {
    const { inviter, token, invite } = await setup()

    const response = await client
      .post(`/convite/${token}`)
      .redirects(0)
      .json({ ...joinBody, email: inviter.email.toUpperCase() })

    response.assertSessionMissing('auth_web')
    await invite.refresh()
    assert.isNull(invite.usedAt)
    assert.lengthOf(await User.all(), 1)
  })

  test('quem entrou pelo convite faz login depois com e-mail e senha', async ({
    client,
    assert,
  }) => {
    const { token } = await setup()
    await client.post(`/convite/${token}`).redirects(0).json(joinBody)

    const login = await client
      .post('/entrar')
      .redirects(0)
      .json({ email: joinBody.email, password: joinBody.password })
    assert.equal(login.header('location'), '/')
  })
})

test.group('Páginas abrem (HTML)', () => {
  test('convite recusado e convite válido abrem com status 200', async ({ client }) => {
    const { token } = await setup()
    const valid = await client.get(`/convite/${token}`)
    valid.assertStatus(200)
    const unknown = await client.get('/convite/token-que-nao-existe')
    unknown.assertStatus(200)
  })

  test('tela Convidar abre para quem está logado', async ({ client }) => {
    const user = await UserFactory.with('couple').create()
    const response = await client.get('/convite').loginAs(user)
    response.assertStatus(200)
  })
})

test.group('Convite aberto por quem já está logado', () => {
  test('mostra que é preciso sair antes', async ({ client, assert }) => {
    const { token } = await setup()
    const logged = await UserFactory.with('couple').create()

    const response = await client
      .get(`/convite/${token}`)
      .header('x-inertia', 'true')
      .loginAs(logged)

    assert.equal(response.body().props.state, 'logged_in')
    assert.notProperty(response.body().props, 'inviterName')
  })

  test('não deixa criar conta nem consome o convite', async ({ client, assert }) => {
    const { token, invite } = await setup()
    const logged = await UserFactory.with('couple').create()

    const response = await client
      .post(`/convite/${token}`)
      .redirects(0)
      .json(joinBody)
      .loginAs(logged)

    response.assertStatus(302)
    assert.equal(response.header('location'), `/convite/${token}`)
    await invite.refresh()
    assert.isNull(invite.usedAt)
    assert.lengthOf(await User.all(), 2)
  })
})
