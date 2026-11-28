import { test } from '@japa/runner'
import { checkEntryOperation, type EntryOperationInput } from '#services/entry_rules'

const account = { openingBalanceCents: 100_00, trackingSince: '2026-03', archived: false }

function input(overrides: Partial<EntryOperationInput>): EntryOperationInput {
  return { account, entries: [], closedMonths: [], ...overrides }
}

const deposit = (amountCents: number, occurredOn = '2026-05-10') => ({
  type: 'deposit' as const,
  amountCents,
  occurredOn,
})
const withdrawal = (amountCents: number, occurredOn = '2026-05-10') => ({
  type: 'withdrawal' as const,
  amountCents,
  occurredOn,
})

test.group('checkEntryOperation: criar', () => {
  test('aceita um aporte válido', ({ assert }) => {
    assert.deepEqual(checkEntryOperation(input({ add: deposit(50_00) })), { allowed: true })
  })

  test('bloqueia conta arquivada (D25)', ({ assert }) => {
    const result = checkEntryOperation(
      input({ account: { ...account, archived: true }, add: deposit(50_00) })
    )
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.equal(result.reason, 'account_archived')
  })

  test('bloqueia data antes do mês de início (D21)', ({ assert }) => {
    const result = checkEntryOperation(input({ add: deposit(50_00, '2026-02-28') }))
    assert.isFalse(result.allowed)
    if (!result.allowed) {
      assert.equal(result.reason, 'before_tracking')
      assert.include(result.message, '03/2026')
    }
  })

  test('aceita o primeiro dia do mês de início', ({ assert }) => {
    assert.isTrue(checkEntryOperation(input({ add: deposit(50_00, '2026-03-01') })).allowed)
  })

  test('bloqueia mês fechado (D14)', ({ assert }) => {
    const result = checkEntryOperation(input({ closedMonths: ['2026-05'], add: deposit(50_00) }))
    assert.isFalse(result.allowed)
    if (!result.allowed) {
      assert.equal(result.reason, 'month_closed')
      assert.include(result.message, '05/2026')
    }
  })

  test('mês fechado de outra data não atrapalha', ({ assert }) => {
    assert.isTrue(
      checkEntryOperation(input({ closedMonths: ['2026-04'], add: deposit(50_00) })).allowed
    )
  })

  test('bloqueia saque maior que o saldo (D23) e diz quanto há', ({ assert }) => {
    const result = checkEntryOperation(input({ add: withdrawal(100_01) }))
    assert.isFalse(result.allowed)
    if (!result.allowed) {
      assert.equal(result.reason, 'negative_balance')
      assert.include(result.message, 'R$ 100,00')
    }
  })

  test('saque igual ao saldo zera a conta e é permitido', ({ assert }) => {
    assert.isTrue(checkEntryOperation(input({ add: withdrawal(100_00) })).allowed)
  })

  test('o saldo considera os lançamentos existentes', ({ assert }) => {
    const entries = [{ type: 'deposit' as const, amountCents: 50_00 }]
    assert.isTrue(checkEntryOperation(input({ entries, add: withdrawal(150_00) })).allowed)
    assert.isFalse(checkEntryOperation(input({ entries, add: withdrawal(150_01) })).allowed)
  })
})

test.group('checkEntryOperation: editar e excluir', () => {
  const entries = [
    { type: 'deposit' as const, amountCents: 50_00 },
    { type: 'withdrawal' as const, amountCents: 20_00 },
  ]

  test('excluir um aporte só é bloqueado se o saldo ficar negativo', ({ assert }) => {
    // saldo 100 + 50 − 20 = 130; sem o aporte de 50 sobram 80
    assert.isTrue(checkEntryOperation(input({ entries, remove: deposit(50_00) })).allowed)

    const tight = checkEntryOperation(
      input({
        account: { ...account, openingBalanceCents: 0 },
        entries,
        remove: deposit(50_00),
      })
    )
    assert.isFalse(tight.allowed)
    if (!tight.allowed) assert.equal(tight.reason, 'negative_balance')
  })

  test('excluir lançamento de mês fechado é bloqueado (D14)', ({ assert }) => {
    const result = checkEntryOperation(
      input({ entries, closedMonths: ['2026-05'], remove: deposit(50_00) })
    )
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.equal(result.reason, 'month_closed')
  })

  test('editar para um mês fechado é bloqueado, mesmo que o mês antigo esteja aberto', ({
    assert,
  }) => {
    const result = checkEntryOperation(
      input({
        entries,
        closedMonths: ['2026-06'],
        remove: deposit(50_00, '2026-05-10'),
        add: deposit(50_00, '2026-06-02'),
      })
    )
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.equal(result.reason, 'month_closed')
  })

  test('editar a partir de um mês fechado é bloqueado', ({ assert }) => {
    const result = checkEntryOperation(
      input({
        entries,
        closedMonths: ['2026-05'],
        remove: deposit(50_00, '2026-05-10'),
        add: deposit(60_00, '2026-06-02'),
      })
    )
    assert.isFalse(result.allowed)
  })

  test('editar o valor avalia o saldo com o valor novo no lugar do antigo', ({ assert }) => {
    // saldo atual 130; trocar o saque de 20 por 150 deixa 0
    assert.isTrue(
      checkEntryOperation(input({ entries, remove: withdrawal(20_00), add: withdrawal(150_00) }))
        .allowed
    )
    const result = checkEntryOperation(
      input({ entries, remove: withdrawal(20_00), add: withdrawal(150_01) })
    )
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.include(result.message, 'negativo')
  })
})
