import { DateTime } from 'luxon'
import { test } from '@japa/runner'
import Goal from '#models/goal'
import { createAccount, createEntry, createUser } from '#tests/helpers'
import { thisMonth } from '#utils/goal_queries'
import { addMonths } from '#utils/year_month'

const inertia = { 'x-inertia': 'true', 'x-inertia-version': '1' }
const form = { ...inertia, referer: '/meta' }

test.group('Meta: acesso', () => {
  test('visitante é mandado ao login', async ({ client, assert }) => {
    for (const [method, path] of [
      ['get', '/meta'],
      ['put', '/meta'],
    ]) {
      const response = await (client as any)[method](path).redirects(0)
      assert.equal(response.status(), 302, `${method} ${path}`)
      assert.equal(response.header('location'), '/entrar', `${method} ${path}`)
    }
  })
})

test.group('Meta: tela', () => {
  test('sem meta, a tela vem vazia e o já investido soma só as contas ativas do casal', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const other = await createUser()
    const picpay = await createAccount(user, { openingBalanceCents: 1_000_00 })
    await createEntry(picpay, user, 'deposit', 500_00)
    await createEntry(picpay, user, 'withdrawal', 100_00)
    await createAccount(user, { openingBalanceCents: 250_00 })
    await createAccount(user, { openingBalanceCents: 0, archivedAt: DateTime.now() })
    await createAccount(other, { openingBalanceCents: 9_999_00 })

    const response = await client.get('/meta').headers(inertia).loginAs(user)
    response.assertStatus(200)
    const { props } = response.body()
    assert.isNull(props.goal)
    assert.equal(props.investedCents, 1_650_00)
    assert.equal(props.currentMonth, thisMonth())
  })

  test('mostra a meta do próprio casal, nunca a de outro', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    await Goal.create({
      coupleId: other.coupleId,
      targetCents: 999_00,
      mode: 'by_monthly_amount',
      targetMonth: null,
      monthlyAmountCents: 10_00,
    })

    const empty = await client.get('/meta').headers(inertia).loginAs(user)
    assert.isNull(empty.body().props.goal)

    await Goal.create({
      coupleId: user.coupleId,
      targetCents: 130_000_00,
      mode: 'by_date',
      targetMonth: '2028-06',
      monthlyAmountCents: null,
    })
    const response = await client.get('/meta').headers(inertia).loginAs(user)
    assert.deepEqual(response.body().props.goal, {
      targetCents: 130_000_00,
      mode: 'by_date',
      targetMonth: '2028-06',
      monthlyAmountCents: null,
    })
  })
})

test.group('Meta: salvar', () => {
  test('cria a meta por data-alvo em centavos e volta ao painel', async ({ client, assert }) => {
    const user = await createUser()

    const response = await client
      .put('/meta')
      .redirects(0)
      .headers(form)
      .loginAs(user)
      .json({ target: '130.000,00', mode: 'by_date', targetMonth: '2028-06' })

    response.assertStatus(303)
    assert.equal(response.header('location'), '/')
    const goal = await Goal.query().where('couple_id', user.coupleId).firstOrFail()
    assert.equal(goal.targetCents, 130_000_00)
    assert.equal(goal.mode, 'by_date')
    assert.equal(goal.targetMonth, '2028-06')
    assert.isNull(goal.monthlyAmountCents)
  })

  test('trocar de modo atualiza a mesma meta e descarta o campo do outro modo', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    await client
      .put('/meta')
      .redirects(0)
      .headers(form)
      .loginAs(user)
      .json({ target: '130.000,00', mode: 'by_date', targetMonth: '2028-06' })

    // O front só envia o campo do modo, mas o servidor também ignora o outro.
    await client.put('/meta').redirects(0).headers(form).loginAs(user).json({
      target: '90.000,50',
      mode: 'by_monthly_amount',
      monthlyAmount: '3.000,00',
      targetMonth: '2028-06',
    })

    const goals = await Goal.query().where('couple_id', user.coupleId)
    assert.lengthOf(goals, 1)
    assert.equal(goals[0].targetCents, 90_000_50)
    assert.equal(goals[0].mode, 'by_monthly_amount')
    assert.equal(goals[0].monthlyAmountCents, 3_000_00)
    assert.isNull(goals[0].targetMonth)

    await client
      .put('/meta')
      .redirects(0)
      .headers(form)
      .loginAs(user)
      .json({ target: '90.000,50', mode: 'by_date', targetMonth: '2029-01' })
    const back = await Goal.query().where('couple_id', user.coupleId).firstOrFail()
    assert.equal(back.mode, 'by_date')
    assert.equal(back.targetMonth, '2029-01')
    assert.isNull(back.monthlyAmountCents)
  })

  test('salvar a meta de um casal não mexe na de outro', async ({ client, assert }) => {
    const user = await createUser()
    const other = await createUser()
    await Goal.create({
      coupleId: other.coupleId,
      targetCents: 50_000_00,
      mode: 'by_date',
      targetMonth: '2027-12',
      monthlyAmountCents: null,
    })

    await client
      .put('/meta')
      .redirects(0)
      .headers(form)
      .loginAs(user)
      .json({ target: '10,00', mode: 'by_date', targetMonth: '2027-01' })

    const untouched = await Goal.query().where('couple_id', other.coupleId).firstOrFail()
    assert.equal(untouched.targetCents, 50_000_00)
    assert.equal(untouched.targetMonth, '2027-12')
    assert.lengthOf(await Goal.all(), 2)
  })

  test('aceita data-alvo no passado (a tela avisa que venceu)', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client
      .put('/meta')
      .redirects(0)
      .headers(form)
      .loginAs(user)
      .json({ target: '1.000,00', mode: 'by_date', targetMonth: '2020-01' })
    response.assertStatus(303)
    const goal = await Goal.firstOrFail()
    assert.equal(goal.targetMonth, '2020-01')
  })

  test('mensagens de erro em português e nada é salvo', async ({ client, assert }) => {
    const user = await createUser()
    const cases: [object, object][] = [
      [
        { target: '0,00', mode: 'by_date', targetMonth: '2028-06' },
        { target: ['O valor deve ser maior que zero.'] },
      ],
      [
        { target: '12.50', mode: 'by_date', targetMonth: '2028-06' },
        { target: ['Informe um valor válido, como 1.234,56.'] },
      ],
      [
        { target: '100.000.000,00', mode: 'by_date', targetMonth: '2028-06' },
        { target: ['O valor deve ser menor que R$ 100 milhões.'] },
      ],
      [{ target: '1.000,00', mode: 'by_date' }, { targetMonth: expectRequired }],
      [
        { target: '1.000,00', mode: 'by_date', targetMonth: '2028-13' },
        { targetMonth: ['Informe o mês no formato AAAA-MM.'] },
      ],
      [
        { target: '1.000,00', mode: 'by_date', targetMonth: '1999-12' },
        { targetMonth: ['Informe um mês entre 2000 e 2100.'] },
      ],
      [{ target: '1.000,00', mode: 'by_monthly_amount' }, { monthlyAmount: expectRequired }],
      [
        { target: '1.000,00', mode: 'by_monthly_amount', monthlyAmount: '0' },
        { monthlyAmount: ['O valor deve ser maior que zero.'] },
      ],
      [
        { target: '1.000,00', mode: 'semanal', targetMonth: '2028-06' },
        { mode: ['Escolha uma opção válida em mode.'] },
      ],
    ]

    for (const [body, expected] of cases) {
      const response = await client.put('/meta').redirects(0).headers(form).loginAs(user).json(body)
      response.assertStatus(303)
      const errors = response.flashMessage('inputErrorsBag') as Record<string, string[]>
      for (const [field, messages] of Object.entries(expected)) {
        if (messages === expectRequired) {
          assert.lengthOf(errors[field], 1, JSON.stringify(body))
          assert.match(errors[field][0], /^Preencha o campo /)
        } else {
          assert.deepEqual(errors[field], messages as string[], JSON.stringify(body))
        }
      }
    }
    assert.lengthOf(await Goal.all(), 0)
  })
})

const expectRequired = Symbol('required')

test.group('Meta: painel', () => {
  test('sem meta, o painel manda goal nulo (convite para definir)', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client.get('/').headers(inertia).loginAs(user)
    response.assertStatus(200)
    assert.isNull(response.body().props.goal)
  })

  test('com meta, o painel traz a projeção com dados reais do casal', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const other = await createUser()
    const account = await createAccount(user, { openingBalanceCents: 1_000_00 })
    await createEntry(account, user, 'deposit', 500_00)
    await createAccount(user, { openingBalanceCents: 7_000_00, archivedAt: DateTime.now() })
    await createAccount(other, { openingBalanceCents: 40_000_00 })

    const month = thisMonth()
    await Goal.create({
      coupleId: user.coupleId,
      targetCents: 4_500_00,
      mode: 'by_date',
      targetMonth: addMonths(month, 2),
      monthlyAmountCents: null,
    })
    // A meta do outro casal não interfere.
    await Goal.create({
      coupleId: other.coupleId,
      targetCents: 1_00,
      mode: 'by_monthly_amount',
      targetMonth: null,
      monthlyAmountCents: 1_00,
    })

    const response = await client.get('/').headers(inertia).loginAs(user)
    const { goal } = response.body().props
    assert.equal(goal.targetCents, 4_500_00)
    assert.equal(goal.mode, 'by_date')
    assert.equal(goal.projection.status, 'on_track')
    assert.equal(goal.projection.remainingCents, 3_000_00)
    assert.equal(goal.projection.percent, 33)
    assert.equal(goal.projection.monthsLeft, 3)
    assert.equal(goal.projection.monthlyNeededCents, 1_000_00)
  })

  test('painel no modo por valor mensal prevê o mês de conclusão', async ({ client, assert }) => {
    const user = await createUser()
    await createAccount(user, { openingBalanceCents: 1_000_00 })
    await Goal.create({
      coupleId: user.coupleId,
      targetCents: 5_000_00,
      mode: 'by_monthly_amount',
      targetMonth: null,
      monthlyAmountCents: 1_500_00,
    })

    const response = await client.get('/').headers(inertia).loginAs(user)
    const { projection } = response.body().props.goal
    assert.equal(projection.monthsNeeded, 3)
    assert.equal(projection.projectedMonth, addMonths(thisMonth(), 2))
  })
})
