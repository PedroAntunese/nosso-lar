import { test } from '@japa/runner'
import {
  CLOSURE_TOLERANCE_CENTS,
  reconcileClosure,
  type ReconciliationEntry,
} from '#services/closure_reconciliation'
import { InvalidMoneyError } from '#utils/money'

const deposit = (amountCents: number): ReconciliationEntry => ({ type: 'deposit', amountCents })
const yieldOf = (amountCents: number): ReconciliationEntry => ({ type: 'yield', amountCents })
const withdrawal = (amountCents: number): ReconciliationEntry => ({
  type: 'withdrawal',
  amountCents,
})

test.group('reconcileClosure / cálculo', () => {
  test('saldo inicial + aportes + rendimentos − saques', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 1_000_00,
      entries: [
        deposit(500_00),
        deposit(250_00),
        yieldOf(12_34),
        yieldOf(3_21),
        withdrawal(100_00),
      ],
      reportedBalanceCents: 1_665_55,
    })

    assert.deepEqual(result, {
      openingBalanceCents: 1_000_00,
      depositsCents: 750_00,
      yieldsCents: 15_55,
      withdrawalsCents: 100_00,
      expectedBalanceCents: 1_665_55,
      reportedBalanceCents: 1_665_55,
      differenceCents: 0,
      canClose: true,
    })
  })

  test('vários rendimentos no mesmo mês são somados', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 0,
      entries: [yieldOf(1), yieldOf(2), yieldOf(3), yieldOf(4)],
      reportedBalanceCents: 10,
    })
    assert.strictEqual(result.yieldsCents, 10)
    assert.isTrue(result.canClose)
  })

  test('mês sem lançamentos: esperado é o saldo inicial', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 42_00,
      entries: [],
      reportedBalanceCents: 42_00,
    })
    assert.strictEqual(result.expectedBalanceCents, 42_00)
    assert.isTrue(result.canClose)
  })

  test('primeira conta, sem saldo inicial', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 0,
      entries: [deposit(300_00)],
      reportedBalanceCents: 300_00,
    })
    assert.isTrue(result.canClose)
  })

  test('diferença positiva quando o banco tem mais que o app', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 100_00,
      entries: [],
      reportedBalanceCents: 101_50,
    })
    assert.strictEqual(result.differenceCents, 1_50)
    assert.isFalse(result.canClose)
  })

  test('diferença negativa quando o banco tem menos que o app', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 100_00,
      entries: [],
      reportedBalanceCents: 98_00,
    })
    assert.strictEqual(result.differenceCents, -2_00)
    assert.isFalse(result.canClose)
  })

  test('saques podem deixar o esperado negativo (bloqueio é regra de lançamento)', ({ assert }) => {
    const result = reconcileClosure({
      openingBalanceCents: 10_00,
      entries: [withdrawal(15_00)],
      reportedBalanceCents: -5_00,
    })
    assert.strictEqual(result.expectedBalanceCents, -5_00)
    assert.isTrue(result.canClose)
  })

  test('não depende da ordem dos lançamentos', ({ assert }) => {
    const entries = [deposit(100), withdrawal(30), yieldOf(7), deposit(50)]
    const forward = reconcileClosure({ openingBalanceCents: 0, entries, reportedBalanceCents: 127 })
    const backward = reconcileClosure({
      openingBalanceCents: 0,
      entries: [...entries].reverse(),
      reportedBalanceCents: 127,
    })
    assert.deepEqual(forward, backward)
  })

  test('não altera a lista recebida', ({ assert }) => {
    const entries = Object.freeze([deposit(100), yieldOf(1)])
    assert.doesNotThrow(() =>
      reconcileClosure({ openingBalanceCents: 0, entries, reportedBalanceCents: 101 })
    )
  })
})

test.group('reconcileClosure / tolerância de R$ 0,05', () => {
  test('a tolerância é 5 centavos', ({ assert }) => {
    assert.strictEqual(CLOSURE_TOLERANCE_CENTS, 5)
  })

  test('diferença de {difference} centavos: fecha = {canClose}')
    .with([
      { difference: 0, canClose: true },
      { difference: 1, canClose: true },
      { difference: 5, canClose: true },
      { difference: -5, canClose: true },
      { difference: 6, canClose: false },
      { difference: -6, canClose: false },
      { difference: 1_000_00, canClose: false },
    ])
    .run(({ assert }, { difference, canClose }) => {
      const result = reconcileClosure({
        openingBalanceCents: 500_00,
        entries: [deposit(200_00), yieldOf(3_17)],
        reportedBalanceCents: 703_17 + difference,
      })
      assert.strictEqual(result.differenceCents, difference)
      assert.strictEqual(result.canClose, canClose)
    })
})

test.group('reconcileClosure / validação', () => {
  test('rejeita saldo inicial que não é inteiro de centavos', ({ assert }) => {
    assert.throws(
      () => reconcileClosure({ openingBalanceCents: 10.5, entries: [], reportedBalanceCents: 0 }),
      InvalidMoneyError
    )
  })

  test('rejeita saldo informado que não é inteiro de centavos', ({ assert }) => {
    assert.throws(
      () => reconcileClosure({ openingBalanceCents: 0, entries: [], reportedBalanceCents: 0.1 }),
      InvalidMoneyError
    )
  })

  test('rejeita lançamento com valor {amountCents}')
    .with([
      { amountCents: 0 },
      { amountCents: -100 },
      { amountCents: 1.5 },
      { amountCents: Number.NaN },
    ])
    .run(({ assert }, { amountCents }) => {
      assert.throws(
        () =>
          reconcileClosure({
            openingBalanceCents: 0,
            entries: [deposit(amountCents)],
            reportedBalanceCents: 0,
          }),
        InvalidMoneyError
      )
    })

  test('rejeita tipo de lançamento desconhecido', ({ assert }) => {
    for (const type of ['transfer', 'toString', '__proto__']) {
      assert.throws(
        () =>
          reconcileClosure({
            openingBalanceCents: 0,
            entries: [{ type: type as ReconciliationEntry['type'], amountCents: 100 }],
            reportedBalanceCents: 100,
          }),
        InvalidMoneyError
      )
    }
  })

  test('rejeita estouro de inteiro seguro', ({ assert }) => {
    assert.throws(
      () =>
        reconcileClosure({
          openingBalanceCents: Number.MAX_SAFE_INTEGER,
          entries: [deposit(1)],
          reportedBalanceCents: 0,
        }),
      InvalidMoneyError
    )
  })
})
