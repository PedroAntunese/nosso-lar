import { test } from '@japa/runner'
import { checkAccountUpdate, checkArchive, type AccountUpdateInput } from '#services/account_rules'

test.group('checkArchive (D25)', () => {
  test('arquiva com saldo zero', ({ assert }) => {
    assert.isTrue(checkArchive({ archived: false, balanceCents: 0 }).allowed)
  })

  test('não arquiva com saldo positivo e diz o saldo', ({ assert }) => {
    const result = checkArchive({ archived: false, balanceCents: 12_34 })
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.include(result.message, 'R$ 12,34')
  })

  test('não arquiva conta já arquivada', ({ assert }) => {
    assert.isFalse(checkArchive({ archived: true, balanceCents: 0 }).allowed)
  })
})

function update(overrides: Partial<AccountUpdateInput>): AccountUpdateInput {
  return {
    archived: false,
    current: { openingBalanceCents: 100_00, trackingSince: '2026-03' },
    next: { openingBalanceCents: 100_00, trackingSince: '2026-03' },
    entries: [],
    earliestEntryMonth: null,
    hasClosedMonth: false,
    ...overrides,
  }
}

test.group('checkAccountUpdate (D21)', () => {
  test('sem mudar saldo inicial nem início, sempre pode (mesmo com mês fechado)', ({ assert }) => {
    assert.isTrue(checkAccountUpdate(update({ hasClosedMonth: true })).allowed)
  })

  test('muda saldo inicial e início sem mês fechado', ({ assert }) => {
    const result = checkAccountUpdate(
      update({ next: { openingBalanceCents: 200_00, trackingSince: '2026-01' } })
    )
    assert.isTrue(result.allowed)
  })

  test('com mês fechado, trocar o saldo inicial é bloqueado', ({ assert }) => {
    const result = checkAccountUpdate(
      update({ hasClosedMonth: true, next: { openingBalanceCents: 1, trackingSince: '2026-03' } })
    )
    assert.isFalse(result.allowed)
  })

  test('com mês fechado, trocar o mês de início é bloqueado', ({ assert }) => {
    const result = checkAccountUpdate(
      update({
        hasClosedMonth: true,
        next: { openingBalanceCents: 100_00, trackingSince: '2026-04' },
      })
    )
    assert.isFalse(result.allowed)
  })

  test('não deixa o início depois do lançamento mais antigo', ({ assert }) => {
    const result = checkAccountUpdate(
      update({
        earliestEntryMonth: '2026-04',
        next: { openingBalanceCents: 100_00, trackingSince: '2026-05' },
      })
    )
    assert.isFalse(result.allowed)
    if (!result.allowed) assert.include(result.message, '04/2026')
  })

  test('não deixa um saldo inicial menor tornar o saldo negativo (D23)', ({ assert }) => {
    const result = checkAccountUpdate(
      update({
        entries: [{ type: 'withdrawal', amountCents: 80_00 }],
        next: { openingBalanceCents: 50_00, trackingSince: '2026-03' },
      })
    )
    assert.isFalse(result.allowed)
  })

  test('conta arquivada não é editada', ({ assert }) => {
    assert.isFalse(checkAccountUpdate(update({ archived: true })).allowed)
  })
})
