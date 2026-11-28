import { test } from '@japa/runner'
import { buildEvolution, type EvolutionAccount, type EvolutionEntry } from '#services/evolution'

function account(overrides: Partial<EvolutionAccount> = {}): EvolutionAccount {
  return {
    id: 1,
    openingBalanceCents: 0,
    trackingSince: '2026-01',
    closedMonths: [],
    ...overrides,
  }
}

function entry(
  type: EvolutionEntry['type'],
  amountCents: number,
  occurredOn: string,
  accountId = 1
): EvolutionEntry {
  return { accountId, type, amountCents, occurredOn }
}

test.group('evolution: histórico do total guardado', () => {
  test('sem contas não há histórico', ({ assert }) => {
    assert.deepEqual(buildEvolution({ accounts: [], entries: [], currentMonth: '2026-03' }), [])
  })

  test('começa no menor mês de início e vai até o mês atual, mesmo sem lançamentos', ({
    assert,
  }) => {
    const months = buildEvolution({
      accounts: [account({ trackingSince: '2026-01', openingBalanceCents: 100_00 })],
      entries: [],
      currentMonth: '2026-03',
    })
    assert.deepEqual(
      months.map((m) => [m.month, m.totalCents]),
      [
        ['2026-01', 100_00],
        ['2026-02', 100_00],
        ['2026-03', 100_00],
      ]
    )
  })

  test('acumula aportes e rendimentos e desconta saques, mês a mês', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account({ openingBalanceCents: 1_000_00 })],
      entries: [
        entry('deposit', 500_00, '2026-01-05'),
        entry('yield', 10_00, '2026-01-31'),
        entry('withdrawal', 200_00, '2026-02-10'),
        entry('deposit', 300_00, '2026-02-15'),
        entry('yield', 5_00, '2026-02-28'),
      ],
      currentMonth: '2026-02',
    })
    assert.deepEqual(months, [
      {
        month: '2026-01',
        totalCents: 1_510_00,
        depositsCents: 500_00,
        yieldsCents: 10_00,
        withdrawalsCents: 0,
        reconciled: false,
      },
      {
        month: '2026-02',
        totalCents: 1_615_00,
        depositsCents: 300_00,
        yieldsCents: 5_00,
        withdrawalsCents: 200_00,
        reconciled: false,
      },
    ])
  })

  test('várias contas somam; conta nova só entra a partir do seu mês de início', ({ assert }) => {
    const months = buildEvolution({
      accounts: [
        account({ id: 1, trackingSince: '2026-01', openingBalanceCents: 100_00 }),
        account({ id: 2, trackingSince: '2026-03', openingBalanceCents: 50_00 }),
      ],
      entries: [entry('deposit', 10_00, '2026-01-10', 1), entry('deposit', 20_00, '2026-03-10', 2)],
      currentMonth: '2026-03',
    })
    assert.deepEqual(
      months.map((m) => m.totalCents),
      [110_00, 110_00, 180_00]
    )
  })

  test('lançamento depois do mês atual não entra', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account()],
      entries: [entry('deposit', 10_00, '2026-02-10'), entry('deposit', 99_00, '2026-04-01')],
      currentMonth: '2026-02',
    })
    assert.equal(months.at(-1)!.totalCents, 10_00)
  })

  test('lançamento de outra conta (fora da lista) é ignorado', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account({ id: 1 })],
      entries: [entry('deposit', 10_00, '2026-01-10', 1), entry('deposit', 77_00, '2026-01-10', 9)],
      currentMonth: '2026-01',
    })
    assert.equal(months[0].totalCents, 10_00)
  })

  test('lançamento anterior ao mês de início cai no primeiro mês da conta', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account({ trackingSince: '2026-02' })],
      entries: [entry('deposit', 10_00, '2026-01-20')],
      currentMonth: '2026-02',
    })
    assert.lengthOf(months, 1)
    assert.equal(months[0].totalCents, 10_00)
    assert.equal(months[0].depositsCents, 10_00)
  })

  test('mês de início depois do mês atual não gera histórico', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account({ trackingSince: '2026-05' })],
      entries: [],
      currentMonth: '2026-03',
    })
    assert.deepEqual(months, [])
  })

  test('o último mês bate com a soma dos saldos (saldo inicial + lançamentos)', ({ assert }) => {
    const accounts = [
      account({ id: 1, openingBalanceCents: 15_000_00 }),
      account({ id: 2, trackingSince: '2026-02' }),
    ]
    const entries = [
      entry('deposit', 1_500_00, '2026-01-05', 1),
      entry('yield', 33_33, '2026-02-28', 1),
      entry('deposit', 800_00, '2026-02-10', 2),
      entry('withdrawal', 100_00, '2026-03-02', 2),
    ]
    const months = buildEvolution({ accounts, entries, currentMonth: '2026-03' })
    const expected = 15_000_00 + 1_500_00 + 33_33 + 800_00 - 100_00
    assert.equal(months.at(-1)!.totalCents, expected)
  })
})

test.group('evolution: meses conferidos', () => {
  test('só é conferido quando todas as contas acompanhadas estão fechadas no mês', ({ assert }) => {
    const months = buildEvolution({
      accounts: [
        account({ id: 1, closedMonths: ['2026-01', '2026-02'] }),
        account({ id: 2, closedMonths: ['2026-01'] }),
      ],
      entries: [],
      currentMonth: '2026-03',
    })
    assert.deepEqual(
      months.map((m) => m.reconciled),
      [true, false, false]
    )
  })

  test('conta que ainda não começou não impede a conferência do mês', ({ assert }) => {
    const months = buildEvolution({
      accounts: [
        account({ id: 1, trackingSince: '2026-01', closedMonths: ['2026-01', '2026-02'] }),
        account({ id: 2, trackingSince: '2026-02', closedMonths: ['2026-02'] }),
      ],
      entries: [],
      currentMonth: '2026-02',
    })
    assert.deepEqual(
      months.map((m) => m.reconciled),
      [true, true]
    )
  })

  test('mês reaberto não é conferido (a lista só traz fechamentos em vigor)', ({ assert }) => {
    const months = buildEvolution({
      accounts: [account({ closedMonths: ['2026-01'] })],
      entries: [],
      currentMonth: '2026-02',
    })
    assert.deepEqual(
      months.map((m) => m.reconciled),
      [true, false]
    )
  })
})
