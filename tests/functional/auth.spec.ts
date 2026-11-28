import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import Couple from '#models/couple'
import User from '#models/user'
import { UserFactory, FACTORY_PASSWORD } from '#database/factories/user_factory'
import { initialsOf } from '#utils/initials'

const signupBody = {
  fullName: 'Maria da Silva',
  email: 'maria@nossolar.test',
  password: 'nossolar123',
}

test.group('Cadastro', () => {
  test('cria o usuário e um casal novo com ele dentro, e já entra', async ({ client, assert }) => {
    const response = await client.post('/cadastro').redirects(0).json(signupBody)

    response.assertStatus(302)
    assert.equal(response.header('location'), '/')

    const users = await User.all()
    assert.lengthOf(users, 1)
    assert.equal(users[0].email, 'maria@nossolar.test')
    assert.equal(users[0].fullName, 'Maria da Silva')
    assert.notEqual(users[0].password, signupBody.password, 'a senha não pode ficar em texto puro')

    const couples = await Couple.all()
    assert.lengthOf(couples, 1)
    assert.equal(users[0].coupleId, couples[0].id)

    // sessão aberta com o usuário recém-criado
    response.assertSession('auth_web', users[0].id)
  })

  test('cada cadastro cria o seu próprio casal', async ({ client, assert }) => {
    await client.post('/cadastro').redirects(0).json(signupBody)
    await client
      .post('/cadastro')
      .redirects(0)
      .json({ ...signupBody, email: 'outra@nossolar.test' })

    const users = await User.all()
    assert.lengthOf(users, 2)
    assert.notEqual(users[0].coupleId, users[1].coupleId)
    assert.lengthOf(await Couple.all(), 2)
  })

  test('e-mail repetido é recusado, sem criar casal', async ({ client, assert }) => {
    await UserFactory.merge({ email: 'maria@nossolar.test' }).with('couple').create()
    const couplesBefore = await Couple.all()

    const response = await client
      .post('/cadastro')
      .redirects(0)
      .json({ ...signupBody, email: 'MARIA@nossolar.test' })

    response.assertStatus(302)
    assert.lengthOf(await User.all(), 1)
    assert.lengthOf(await Couple.all(), couplesBefore.length)
  })

  test('mensagens de erro saem em português', async ({ client, assert }) => {
    const response = await client
      .post('/cadastro')
      .redirects(0)
      .header('x-inertia', 'true')
      .header('referer', '/cadastro')
      .json({ fullName: '', email: 'nao-e-email', password: 'curta' })

    response.assertStatus(302)
    assert.lengthOf(await User.all(), 0)

    const errors = response.flashMessage('inputErrorsBag')
    assert.deepEqual(errors, {
      fullName: ['Preencha o campo nome.'],
      email: ['Informe um e-mail válido.'],
      password: ['O campo senha deve ter pelo menos 8 caracteres.'],
    })
  })

  test('não deixa criar usuário sem casal', async ({ assert }) => {
    await assert.rejects(() =>
      db.table('users').insert({
        email: 'sem-casal@nossolar.test',
        password: 'x',
        created_at: '2026-01-01 00:00:00',
      })
    )
  })
})

test.group('Login e logout', () => {
  test('entra com e-mail e senha corretos', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()

    const response = await client
      .post('/entrar')
      .redirects(0)
      .json({ email: user.email, password: FACTORY_PASSWORD })

    response.assertStatus(302)
    assert.equal(response.header('location'), '/')

    response.assertSession('auth_web', user.id)
  })

  test('o e-mail não diferencia maiúsculas de minúsculas', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()

    const response = await client
      .post('/entrar')
      .redirects(0)
      .json({ email: user.email.toUpperCase(), password: FACTORY_PASSWORD })

    assert.equal(response.header('location'), '/')
  })

  test('senha errada não entra', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()

    const response = await client
      .post('/entrar')
      .redirects(0)
      .header('referer', '/entrar')
      .json({ email: user.email, password: 'senha-errada-999' })

    response.assertStatus(302)
    assert.equal(response.header('location'), '/entrar')
    response.assertSessionMissing('auth_web')
    assert.deepEqual(response.flashMessage('errorsBag'), { email: 'E-mail ou senha incorretos.' })
  })

  test('e-mail desconhecido dá a mesma resposta da senha errada', async ({ client, assert }) => {
    const response = await client
      .post('/entrar')
      .redirects(0)
      .header('referer', '/entrar')
      .json({ email: 'ninguem@nossolar.test', password: 'qualquer-senha-123' })

    response.assertStatus(302)
    response.assertSessionMissing('auth_web')
    assert.deepEqual(response.flashMessage('errorsBag'), { email: 'E-mail ou senha incorretos.' })
  })

  test('sair encerra a sessão', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()

    const logout = await client.post('/sair').redirects(0).loginAs(user)
    logout.assertStatus(302)
    assert.equal(logout.header('location'), '/boas-vindas')
    logout.assertSessionMissing('auth_web')
  })

  test('visitante não consegue sair', async ({ client, assert }) => {
    const response = await client.post('/sair').redirects(0)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/entrar')
  })
})

test.group('Rotas protegidas', () => {
  test('visitante em / vai para as boas-vindas', async ({ client, assert }) => {
    const response = await client.get('/').redirects(0)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/boas-vindas')
  })

  test('visitante nas demais telas do app vai para o login', async ({ client, assert }) => {
    for (const path of ['/contas', '/evolucao', '/comodos']) {
      const response = await client.get(path).redirects(0)
      response.assertStatus(302)
      assert.equal(response.header('location'), '/entrar')
    }
  })

  test('boas-vindas, entrar e cadastro abrem para visitante', async ({ client }) => {
    for (const path of ['/boas-vindas', '/entrar', '/cadastro']) {
      const response = await client.get(path).redirects(0)
      response.assertStatus(200)
    }
  })

  test('usuário logado abre as telas do app', async ({ client }) => {
    const user = await UserFactory.with('couple').create()
    for (const path of ['/', '/contas', '/evolucao', '/comodos']) {
      const response = await client.get(path).redirects(0).loginAs(user)
      response.assertStatus(200)
    }
  })

  test('usuário logado não vê as telas de visitante', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()
    for (const path of ['/boas-vindas', '/entrar', '/cadastro']) {
      const response = await client.get(path).redirects(0).loginAs(user)
      response.assertStatus(302)
      assert.equal(response.header('location'), '/')
    }
  })
})

test.group('Dados compartilhados com as telas', () => {
  test('expõe usuário (com iniciais) e casal ao usuário logado', async ({ client, assert }) => {
    const user = await UserFactory.merge({ fullName: 'Pedro Antunes' }).with('couple').create()
    const partner = await UserFactory.merge({ coupleId: user.coupleId }).create()
    await UserFactory.with('couple').create() // de outro casal: não conta

    const response = await client.get('/').header('x-inertia', 'true').loginAs(user)
    const { props } = response.body()

    assert.deepEqual(props.user, {
      id: user.id,
      fullName: 'Pedro Antunes',
      email: user.email,
      initials: 'PA',
    })
    assert.deepEqual(props.couple, {
      id: user.coupleId,
      membersCount: 2,
      partner: {
        fullName: partner.fullName,
        initials: initialsOf(partner.fullName, partner.email),
      },
    })
    assert.notProperty(props.user, 'password')
    assert.equal(partner.coupleId, user.coupleId)
  })

  test('casal recém-criado tem 1 membro', async ({ client, assert }) => {
    const user = await UserFactory.with('couple').create()
    const response = await client.get('/').header('x-inertia', 'true').loginAs(user)
    assert.equal(response.body().props.couple.membersCount, 1)
    assert.isNull(response.body().props.couple.partner)
  })

  test('visitante recebe usuário e casal nulos', async ({ client, assert }) => {
    const response = await client.get('/boas-vindas').header('x-inertia', 'true')
    const { props } = response.body()
    assert.isNull(props.user)
    assert.isNull(props.couple)
  })
})
