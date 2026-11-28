import { test } from '@japa/runner'
import { assertCents, formatBRL, InvalidMoneyError, parseBRL, sumCents } from '#utils/money'

test.group('money / parseBRL', () => {
  test('lê "{input}" como {expected} centavos')
    .with([
      { input: '1.234,56', expected: 123456 },
      { input: '1234,56', expected: 123456 },
      { input: 'R$ 1.234,56', expected: 123456 },
      { input: `R$${String.fromCharCode(160)}1.234,56`, expected: 123456 },
      { input: '  10 ', expected: 1000 },
      { input: '0,5', expected: 50 },
      { input: '0,05', expected: 5 },
      { input: '1.000.000', expected: 100000000 },
      { input: '-3,00', expected: -300 },
      { input: '-0,00', expected: 0 },
    ])
    .run(({ assert }, { input, expected }) => {
      assert.strictEqual(parseBRL(input), expected)
    })

  test('rejeita "{input}"')
    .with([
      { input: '' },
      { input: 'R$' },
      { input: 'abc' },
      { input: '12.50' },
      { input: '1,234' },
      { input: '12,345' },
      { input: '1.23,00' },
      { input: '1..000' },
      { input: '--1' },
      { input: '99999999999999999999' },
    ])
    .run(({ assert }, { input }) => {
      assert.throws(() => parseBRL(input), InvalidMoneyError)
    })

  test('não sofre erro de ponto flutuante (0,1 + 0,2)', ({ assert }) => {
    assert.strictEqual(parseBRL('0,10') + parseBRL('0,20'), parseBRL('0,30'))
  })
})

test.group('money / formatBRL', () => {
  test('formata {value} como "{expected}"')
    .with([
      { value: 0, expected: 'R$ 0,00' },
      { value: 5, expected: 'R$ 0,05' },
      { value: 100, expected: 'R$ 1,00' },
      { value: 123456, expected: 'R$ 1.234,56' },
      { value: 100000000, expected: 'R$ 1.000.000,00' },
      { value: -5, expected: '-R$ 0,05' },
    ])
    .run(({ assert }, { value, expected }) => {
      assert.strictEqual(formatBRL(value), expected)
    })

  test('ida e volta com parseBRL', ({ assert }) => {
    for (const value of [0, 1, 99, 100, 123456, 987654321, -4200]) {
      assert.strictEqual(parseBRL(formatBRL(value)), value)
    }
  })

  test('rejeita valor que não é inteiro de centavos', ({ assert }) => {
    assert.throws(() => formatBRL(10.5), InvalidMoneyError)
  })
})

test.group('money / assertCents e sumCents', () => {
  test('aceita inteiros e rejeita o resto', ({ assert }) => {
    assert.doesNotThrow(() => assertCents(0))
    assert.doesNotThrow(() => assertCents(-10))
    for (const bad of [1.5, Number.NaN, Number.POSITIVE_INFINITY, '10', null, undefined, 2 ** 53]) {
      assert.throws(() => assertCents(bad), InvalidMoneyError)
    }
  })

  test('soma inteiros', ({ assert }) => {
    assert.strictEqual(sumCents([]), 0)
    assert.strictEqual(sumCents([10, 20, -5]), 25)
  })

  test('rejeita parcela inválida e estouro', ({ assert }) => {
    assert.throws(() => sumCents([10, 0.5]), InvalidMoneyError)
    assert.throws(() => sumCents([Number.MAX_SAFE_INTEGER, 1]), InvalidMoneyError)
  })
})
