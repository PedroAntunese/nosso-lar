import { test } from '@japa/runner'
import { balanceAfter, computeBalance, signedAmount } from '#services/account_balance'
import { InvalidMoneyError } from '#utils/money'

test.group('computeBalance', () => {
  test('conta sem lançamentos tem o saldo inicial', ({ assert }) => {
    assert.equal(computeBalance({ openingBalanceCents: 15_000_00, entries: [] }), 15_000_00)
    assert.equal(computeBalance({ openingBalanceCents: 0, entries: [] }), 0)
  })

  test('soma aportes e rendimentos e subtrai saques', ({ assert }) => {
    const balance = computeBalance({
      openingBalanceCents: 1_000_00,
      entries: [
        { type: 'deposit', amountCents: 500_00 },
        { type: 'yield', amountCents: 12_34 },
        { type: 'yield', amountCents: 66 },
        { type: 'withdrawal', amountCents: 200_00 },
      ],
    })
    assert.equal(balance, 1_313_00)
  })

  test('centavos não perdem precisão', ({ assert }) => {
    const balance = computeBalance({
      openingBalanceCents: 0,
      entries: Array.from({ length: 10 }, () => ({ type: 'deposit' as const, amountCents: 10 })),
    })
    assert.equal(balance, 100)
  })

  test('rejeita saldo inicial negativo ou fracionado', ({ assert }) => {
    assert.throws(() => computeBalance({ openingBalanceCents: -1, entries: [] }), InvalidMoneyError)
    assert.throws(
      () => computeBalance({ openingBalanceCents: 10.5, entries: [] }),
      InvalidMoneyError
    )
  })

  test('rejeita lançamento inválido', ({ assert }) => {
    const bad = (entry: any) => () => computeBalance({ openingBalanceCents: 0, entries: [entry] })
    assert.throws(bad({ type: 'deposit', amountCents: 0 }), InvalidMoneyError)
    assert.throws(bad({ type: 'deposit', amountCents: -5 }), InvalidMoneyError)
    assert.throws(bad({ type: 'deposit', amountCents: 1.5 }), InvalidMoneyError)
    assert.throws(bad({ type: 'transfer', amountCents: 5 }), InvalidMoneyError)
  })

  test('signedAmount dá o sinal de cada tipo', ({ assert }) => {
    assert.equal(signedAmount({ type: 'deposit', amountCents: 10 }), 10)
    assert.equal(signedAmount({ type: 'yield', amountCents: 10 }), 10)
    assert.equal(signedAmount({ type: 'withdrawal', amountCents: 10 }), -10)
  })
})

test.group('balanceAfter (D23)', () => {
  // saldo atual: 100 + 50 − 30 = 120
  const account = {
    openingBalanceCents: 100_00,
    entries: [
      { type: 'deposit' as const, amountCents: 50_00 },
      { type: 'withdrawal' as const, amountCents: 30_00 },
    ],
  }

  test('criar saque até o saldo é permitido, e deixar zero também', ({ assert }) => {
    assert.deepEqual(
      balanceAfter(account, { add: [{ type: 'withdrawal', amountCents: 119_99 }] }),
      { balanceCents: 1, allowed: true }
    )
    assert.deepEqual(
      balanceAfter(account, { add: [{ type: 'withdrawal', amountCents: 120_00 }] }),
      { balanceCents: 0, allowed: true }
    )
  })

  test('criar saque maior que o saldo é bloqueado', ({ assert }) => {
    assert.deepEqual(
      balanceAfter(account, { add: [{ type: 'withdrawal', amountCents: 120_01 }] }),
      { balanceCents: -1, allowed: false }
    )
  })

  test('excluir um aporte que sustenta saques é bloqueado', ({ assert }) => {
    const result = balanceAfter(
      {
        openingBalanceCents: 0,
        entries: [
          { type: 'deposit', amountCents: 100_00 },
          { type: 'withdrawal', amountCents: 80_00 },
        ],
      },
      { remove: [{ type: 'deposit', amountCents: 100_00 }] }
    )
    assert.deepEqual(result, { balanceCents: -80_00, allowed: false })
  })

  test('excluir um saque sempre é permitido', ({ assert }) => {
    const result = balanceAfter(account, { remove: [{ type: 'withdrawal', amountCents: 30_00 }] })
    assert.deepEqual(result, { balanceCents: 150_00, allowed: true })
  })

  test('editar troca o valor antigo pelo novo', ({ assert }) => {
    const grow = balanceAfter(account, {
      remove: [{ type: 'withdrawal', amountCents: 30_00 }],
      add: [{ type: 'withdrawal', amountCents: 150_00 }],
    })
    assert.deepEqual(grow, { balanceCents: 0, allowed: true })

    const tooMuch = balanceAfter(account, {
      remove: [{ type: 'withdrawal', amountCents: 30_00 }],
      add: [{ type: 'withdrawal', amountCents: 150_01 }],
    })
    assert.deepEqual(tooMuch, { balanceCents: -1, allowed: false })
  })

  test('mudar o tipo de um lançamento conta como remover e adicionar', ({ assert }) => {
    // aporte de 50 vira saque de 50: 100 − 30 − 50 = 20
    const result = balanceAfter(account, {
      remove: [{ type: 'deposit', amountCents: 50_00 }],
      add: [{ type: 'withdrawal', amountCents: 50_00 }],
    })
    assert.deepEqual(result, { balanceCents: 20_00, allowed: true })
  })

  test('remover lançamento que não existe na conta lança erro', ({ assert }) => {
    assert.throws(
      () => balanceAfter(account, { remove: [{ type: 'deposit', amountCents: 1 }] }),
      InvalidMoneyError
    )
  })

  test('não altera a lista recebida', ({ assert }) => {
    const entries = [{ type: 'deposit' as const, amountCents: 50_00 }]
    balanceAfter(
      { openingBalanceCents: 0, entries },
      { remove: [{ type: 'deposit', amountCents: 50_00 }] }
    )
    assert.lengthOf(entries, 1)
  })

  test('sem mudança devolve o saldo atual', ({ assert }) => {
    assert.deepEqual(balanceAfter(account, {}), { balanceCents: 120_00, allowed: true })
  })
})
