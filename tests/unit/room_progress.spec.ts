import { test } from '@japa/runner'
import {
  lowestQuote,
  lowestQuoteIds,
  moveId,
  overallProgress,
  paidAmount,
  progressOf,
} from '#services/room_progress'

const items = (...flags: boolean[]) => flags.map((purchased) => ({ purchased }))

test.group('progressOf', () => {
  test('cômodo sem itens vale 0%', ({ assert }) => {
    assert.deepEqual(progressOf([]), { total: 0, purchased: 0, percent: 0 })
  })

  test('nenhum comprado vale 0%', ({ assert }) => {
    assert.equal(progressOf(items(false, false)).percent, 0)
  })

  test('metade comprada vale 50%', ({ assert }) => {
    assert.deepEqual(progressOf(items(true, false)), { total: 2, purchased: 1, percent: 50 })
  })

  test('arredonda para o inteiro mais próximo', ({ assert }) => {
    assert.equal(progressOf(items(true, false, false)).percent, 33)
    assert.equal(progressOf(items(true, true, false)).percent, 67)
  })

  test('tudo comprado vale 100%', ({ assert }) => {
    assert.equal(progressOf(items(true, true, true)).percent, 100)
  })

  test('só mostra 100% quando tudo foi comprado', ({ assert }) => {
    const many = Array.from({ length: 200 }, (_, index) => ({ purchased: index !== 0 }))
    assert.equal(progressOf(many).percent, 99)
  })
})

test.group('overallProgress', () => {
  test('soma os itens de todos os cômodos, sem tirar média de porcentagens', ({ assert }) => {
    // cômodo A: 1 de 1 (100%); cômodo B: 0 de 3 (0%) → média das % seria 50%, o certo é 1/4 = 25%
    const result = overallProgress([{ items: items(true) }, { items: items(false, false, false) }])
    assert.deepEqual(result, { total: 4, purchased: 1, percent: 25 })
  })

  test('sem cômodos ou com cômodos vazios vale 0%', ({ assert }) => {
    assert.equal(overallProgress([]).percent, 0)
    assert.equal(overallProgress([{ items: [] }, { items: [] }]).percent, 0)
  })
})

test.group('lowestQuote', () => {
  test('sem orçamentos devolve nulo', ({ assert }) => {
    assert.isNull(lowestQuote([]))
  })

  test('escolhe o de menor valor', ({ assert }) => {
    const quotes = [
      { id: 1, amountCents: 1500_00 },
      { id: 2, amountCents: 1299_90 },
      { id: 3, amountCents: 1800_00 },
    ]
    assert.equal(lowestQuote(quotes)?.id, 2)
  })

  test('em empate fica o mais antigo', ({ assert }) => {
    const quotes = [
      { id: 7, amountCents: 100_00 },
      { id: 4, amountCents: 100_00 },
    ]
    assert.equal(lowestQuote(quotes)?.id, 4)
  })
})

test.group('lowestQuoteIds', () => {
  test('com um orçamento só não destaca nada', ({ assert }) => {
    assert.deepEqual(lowestQuoteIds([{ id: 1, amountCents: 10_00 }]), [])
  })

  test('destaca todos os que empatam no menor valor', ({ assert }) => {
    const quotes = [
      { id: 1, amountCents: 50_00 },
      { id: 2, amountCents: 40_00 },
      { id: 3, amountCents: 40_00 },
    ]
    assert.deepEqual(lowestQuoteIds(quotes), [2, 3])
  })
})

test.group('paidAmount', () => {
  const quotes = [
    { id: 1, amountCents: 900_00 },
    { id: 2, amountCents: 1000_00 },
  ]

  test('com orçamento escolhido, vale o dele', ({ assert }) => {
    assert.equal(paidAmount({ amountCents: 1200_00, chosenQuoteId: 2 }, quotes), 1000_00)
  })

  test('sem orçamento escolhido, vale o valor do item', ({ assert }) => {
    assert.equal(paidAmount({ amountCents: 1200_00, chosenQuoteId: null }, quotes), 1200_00)
    assert.isNull(paidAmount({ amountCents: null, chosenQuoteId: null }, quotes))
  })

  test('orçamento escolhido que não existe mais cai no valor do item', ({ assert }) => {
    assert.equal(paidAmount({ amountCents: 1200_00, chosenQuoteId: 99 }, quotes), 1200_00)
  })
})

test.group('moveId', () => {
  test('sobe e desce uma posição', ({ assert }) => {
    assert.deepEqual(moveId([1, 2, 3], 2, 'up'), [2, 1, 3])
    assert.deepEqual(moveId([1, 2, 3], 2, 'down'), [1, 3, 2])
  })

  test('nas pontas não muda nada', ({ assert }) => {
    assert.deepEqual(moveId([1, 2, 3], 1, 'up'), [1, 2, 3])
    assert.deepEqual(moveId([1, 2, 3], 3, 'down'), [1, 2, 3])
  })

  test('id desconhecido não muda nada e não altera a lista original', ({ assert }) => {
    const original = [1, 2, 3]
    assert.deepEqual(moveId(original, 9, 'up'), [1, 2, 3])
    moveId(original, 2, 'up')
    assert.deepEqual(original, [1, 2, 3])
  })
})
