import { test } from '@japa/runner'
import { buildStatement, lastClosedMonth } from '#services/account_statement'
import type { EntryType } from '#services/closure_reconciliation'

const entry = (type: EntryType, amountCents: number, occurredOn: string) => ({
  type,
  amountCents,
  occurredOn,
})

test.group('buildStatement', () => {
  test('agrupa por mês, do mais recente ao mais antigo, com totais por tipo', ({ assert }) => {
    const months = buildStatement({
      currentMonth: '2026-05',
      closedMonths: ['2026-03'],
      entries: [
        entry('deposit', 100_00, '2026-03-05'),
        entry('yield', 1_50, '2026-05-02'),
        entry('yield', 2_50, '2026-05-20'),
        entry('deposit', 50_00, '2026-05-10'),
        entry('withdrawal', 20_00, '2026-05-11'),
      ],
    })

    assert.deepEqual(
      months.map((m) => m.month),
      ['2026-05', '2026-03']
    )
    const may = months[0]
    assert.equal(may.depositsCents, 50_00)
    assert.equal(may.yieldsCents, 4_00)
    assert.equal(may.withdrawalsCents, 20_00)
    assert.isFalse(may.closed)
    assert.deepEqual(
      may.entries.map((e) => e.occurredOn),
      ['2026-05-20', '2026-05-11', '2026-05-10', '2026-05-02']
    )
    assert.isTrue(months[1].closed)
  })

  test('o mês atual aparece mesmo vazio, e meses vazios abertos no meio não', ({ assert }) => {
    const months = buildStatement({
      currentMonth: '2026-06',
      closedMonths: [],
      entries: [entry('deposit', 10_00, '2026-03-05')],
    })
    assert.deepEqual(
      months.map((m) => m.month),
      ['2026-06', '2026-03']
    )
    assert.equal(months[0].depositsCents, 0)
  })

  test('mês fechado sem lançamentos aparece como fechado', ({ assert }) => {
    const months = buildStatement({
      currentMonth: '2026-06',
      closedMonths: ['2026-04'],
      entries: [],
    })
    assert.deepEqual(
      months.map((m) => [m.month, m.closed]),
      [
        ['2026-06', false],
        ['2026-04', true],
      ]
    )
  })

  test('lançamento em mês futuro também entra', ({ assert }) => {
    const months = buildStatement({
      currentMonth: '2026-06',
      closedMonths: [],
      entries: [entry('deposit', 10_00, '2026-08-01')],
    })
    assert.equal(months[0].month, '2026-08')
  })
})

test.group('lastClosedMonth', () => {
  test('devolve o maior mês fechado', ({ assert }) => {
    assert.equal(lastClosedMonth(['2026-03', '2026-05', '2026-04']), '2026-05')
  })

  test('sem fechamentos devolve null', ({ assert }) => {
    assert.isNull(lastClosedMonth([]))
  })
})
