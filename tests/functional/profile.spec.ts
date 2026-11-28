import { test } from '@japa/runner'
import { UserFactory } from '#database/factories/user_factory'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }

test.group('Meu perfil', () => {
  test('visitante é mandado ao login', async ({ client, assert }) => {
    const response = await client.get('/perfil').redirects(0)
    assert.equal(response.status(), 302)
    assert.equal(response.header('location'), '/entrar')
  })

  test('mostra você e o seu par, sem dados de outro casal', async ({ client, assert }) => {
    const user = await UserFactory.merge({ fullName: 'Pedro Antunes' }).with('couple').create()
    const partner = await UserFactory.merge({
      coupleId: user.coupleId,
      fullName: 'Ana Lima',
      email: 'ana@nossolar.test',
    }).create()
    await UserFactory.with('couple').create() // de outro casal

    const response = await client.get('/perfil').headers(inertia).loginAs(user)
    response.assertStatus(200)
    const { component, props } = response.body()

    assert.equal(component, 'perfil')
    assert.include(props.me, { fullName: 'Pedro Antunes', email: user.email, initials: 'PA' })
    assert.match(props.me.memberSince, /^\d{4}-\d{2}-\d{2}$/)
    assert.include(props.partner, {
      fullName: 'Ana Lima',
      email: 'ana@nossolar.test',
      initials: 'AL',
    })
    assert.equal(partner.coupleId, user.coupleId)
  })

  test('sem par, o perfil do par vem vazio (a tela oferece o convite)', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.with('couple').create()
    const response = await client.get('/perfil').headers(inertia).loginAs(user)
    assert.isNull(response.body().props.partner)
  })
})
