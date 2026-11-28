import { test } from '@japa/runner'
import {
  checkCloseMonth,
  monthsToReopen,
  nextMonthToClose,
  openingBalanceFor,
  pendingMonth,
} from '#services/closure_flow'
import { lastDayOfMonth } from '#utils/year_month'

const account = { trackingSince: '2026-01', archived: false }

/** Meses de 2026-01 até o anterior a `month`: "tudo fechado até aqui". */
function monthsBefore(month: string): string[] {
  const result: string[] = []
  let year = 2026
  let m = 1
  while (`${year}-${String(m).padStart(2, '0')}` < month) {
    result.push(`${year}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      year += 1
      m = 1
    }
  }
  return result
}

test.group('nextMonthToClose', () => {
  test('sem fechamentos, é o mês de início', ({ assert }) => {
    assert.equal(nextMonthToClose({ trackingSince: '2026-03', closedMonths: [] }), '2026-03')
  })

  test('é o mês seguinte ao último fechado, inclusive na virada do ano', ({ assert }) => {
    assert.equal(
      nextMonthToClose({ trackingSince: '2026-01', closedMonths: ['2026-01', '2026-02'] }),
      '2026-03'
    )
    assert.equal(
      nextMonthToClose({ trackingSince: '2026-11', closedMonths: ['2026-12', '2026-11'] }),
      '2027-01'
    )
  })

  test('um fechamento fora de ordem não pula o primeiro mês aberto', ({ assert }) => {
    assert.equal(
      nextMonthToClose({ trackingSince: '2026-01', closedMonths: ['2026-02'] }),
      '2026-01'
    )
  })
})

test.group('openingBalanceFor', () => {
  const closures = [
    { month: '2026-01', reportedBalanceCents: 1_050_00 },
    { month: '2026-02', reportedBalanceCents: 1_200_00 },
  ]
  const base = { trackingSince: '2026-01', accountOpeningBalanceCents: 1_000_00, closures }

  test('no mês de início vem do saldo inicial da conta (D21)', ({ assert }) => {
    assert.strictEqual(openingBalanceFor({ ...base, month: '2026-01' }), 1_000_00)
  })

  test('nos demais vem do saldo informado no fechamento do mês anterior', ({ assert }) => {
    assert.strictEqual(openingBalanceFor({ ...base, month: '2026-02' }), 1_050_00)
    assert.strictEqual(openingBalanceFor({ ...base, month: '2026-03' }), 1_200_00)
  })

  test('saldo inicial da conta zero é um ponto de partida válido', ({ assert }) => {
    assert.strictEqual(
      openingBalanceFor({ ...base, accountOpeningBalanceCents: 0, month: '2026-01' }),
      0
    )
  })

  test('sem o fechamento do mês anterior, ou antes do início, não há saldo inicial', ({
    assert,
  }) => {
    assert.isNull(openingBalanceFor({ ...base, month: '2026-04' }))
    assert.isNull(openingBalanceFor({ ...base, month: '2025-12' }))
  })
})

test.group('checkCloseMonth', () => {
  const check = (
    month: string,
    today: string,
    closedMonths: string[] = [],
    overrides: Partial<typeof account> = {}
  ) => checkCloseMonth({ month, today, account: { ...account, ...overrides }, closedMonths })

  test('o mês de início fecha depois de terminar', ({ assert }) => {
    assert.deepEqual(check('2026-01', '2026-02-01'), { allowed: true })
  })

  test('o mês atual só fecha a partir do último dia (D26)', ({ assert }) => {
    const early = check('2026-02', '2026-02-27', ['2026-01'])
    assert.equal(early.allowed === false && early.reason, 'month_not_ended')
    assert.include(early.allowed === false ? early.message : '', '28/02/2026')

    assert.isTrue(check('2026-02', '2026-02-28', ['2026-01']).allowed)
    assert.isTrue(check('2028-02', '2028-02-29', monthsBefore('2028-02')).allowed)
    assert.isFalse(check('2028-02', '2028-02-28', monthsBefore('2028-02')).allowed)
  })

  test('mês futuro nunca fecha', ({ assert }) => {
    const result = check('2026-04', '2026-02-28', ['2026-01', '2026-02', '2026-03'])
    assert.equal(result.allowed === false && result.reason, 'month_not_ended')
  })

  test('fecha em ordem: exige o mês anterior fechado (D26)', ({ assert }) => {
    const result = check('2026-03', '2026-04-05', ['2026-01'])
    assert.equal(result.allowed === false && result.reason, 'previous_open')
    assert.include(result.allowed === false ? result.message : '', '02/2026')
    assert.isTrue(check('2026-03', '2026-04-05', ['2026-01', '2026-02']).allowed)
  })

  test('mês já fechado e mês antes do início não fecham', ({ assert }) => {
    const closed = check('2026-01', '2026-03-01', ['2026-01'])
    assert.equal(closed.allowed === false && closed.reason, 'already_closed')
    const before = check('2025-12', '2026-03-01')
    assert.equal(before.allowed === false && before.reason, 'before_tracking')
  })

  test('conta arquivada não fecha mês (D25)', ({ assert }) => {
    const result = check('2026-01', '2026-03-01', [], { archived: true })
    assert.equal(result.allowed === false && result.reason, 'account_archived')
  })

  test('data de hoje inválida lança erro', ({ assert }) => {
    assert.throws(() => check('2026-01', 'ontem'))
  })
})

test.group('pendingMonth', () => {
  const base = { trackingSince: '2026-01', archived: false }

  test('é o próximo mês a fechar quando ele já terminou', ({ assert }) => {
    assert.equal(pendingMonth({ ...base, closedMonths: [], today: '2026-03-10' }), '2026-01')
    assert.equal(
      pendingMonth({ ...base, closedMonths: ['2026-01', '2026-02'], today: '2026-04-01' }),
      '2026-03'
    )
  })

  test('não há pendência se o próximo mês ainda não terminou', ({ assert }) => {
    assert.isNull(pendingMonth({ ...base, closedMonths: [], today: '2026-01-30' }))
    assert.equal(pendingMonth({ ...base, closedMonths: [], today: '2026-01-31' }), '2026-01')
    assert.isNull(
      pendingMonth({ ...base, closedMonths: ['2026-01', '2026-02'], today: '2026-03-15' })
    )
  })

  test('conta arquivada não tem pendência (D25)', ({ assert }) => {
    assert.isNull(pendingMonth({ ...base, archived: true, closedMonths: [], today: '2026-06-01' }))
  })
})

test.group('monthsToReopen', () => {
  const closed = ['2026-03', '2026-01', '2026-02', '2026-04']

  test('reabrir M reabre M e os meses seguintes fechados, em ordem (P01)', ({ assert }) => {
    assert.deepEqual(monthsToReopen('2026-02', closed), ['2026-02', '2026-03', '2026-04'])
  })

  test('reabrir o último fechado reabre só ele', ({ assert }) => {
    assert.deepEqual(monthsToReopen('2026-04', closed), ['2026-04'])
  })

  test('mês que não está fechado não reabre nada', ({ assert }) => {
    assert.deepEqual(monthsToReopen('2026-05', closed), [])
  })
})

test.group('lastDayOfMonth', () => {
  test('respeita meses de 30 e 31 dias e anos bissextos', ({ assert }) => {
    assert.equal(lastDayOfMonth('2026-01'), '2026-01-31')
    assert.equal(lastDayOfMonth('2026-04'), '2026-04-30')
    assert.equal(lastDayOfMonth('2026-02'), '2026-02-28')
    assert.equal(lastDayOfMonth('2028-02'), '2028-02-29')
    assert.equal(lastDayOfMonth('1900-02'), '1900-02-28')
    assert.equal(lastDayOfMonth('2000-02'), '2000-02-29')
  })
})
