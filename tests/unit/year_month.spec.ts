import { test } from '@japa/runner'
import {
  addMonths,
  assertYearMonth,
  compareMonths,
  currentMonth,
  diffMonths,
  isYearMonth,
  InvalidYearMonthError,
  monthOfDate,
  monthRange,
  subtractMonths,
} from '#utils/year_month'

test.group('year_month: validação', () => {
  test('aceita AAAA-MM válido', ({ assert }) => {
    assert.isTrue(isYearMonth('2026-11'))
    assert.isTrue(isYearMonth('2026-01'))
    assert.isTrue(isYearMonth('2026-12'))
  })

  test('rejeita formatos e meses inválidos', ({ assert }) => {
    for (const value of [
      '2026-00',
      '2026-13',
      '2026-1',
      '26-11',
      '2026/11',
      '2026-11-01',
      '',
      ' 2026-11',
    ]) {
      assert.isFalse(isYearMonth(value), `"${value}" não deveria ser válido`)
    }
    assert.isFalse(isYearMonth(202611))
    assert.isFalse(isYearMonth(null))
    assert.isFalse(isYearMonth(undefined))
  })

  test('assertYearMonth lança com mensagem em português', ({ assert }) => {
    assert.throws(
      () => assertYearMonth('2026-13', 'mês de início'),
      /mês de início deve estar no formato AAAA-MM/
    )
    assert.doesNotThrow(() => assertYearMonth('2026-11'))
  })
})

test.group('year_month: aritmética', () => {
  test('soma meses dentro do ano e virando o ano', ({ assert }) => {
    assert.equal(addMonths('2026-01', 1), '2026-02')
    assert.equal(addMonths('2026-11', 1), '2026-12')
    assert.equal(addMonths('2026-12', 1), '2027-01')
    assert.equal(addMonths('2026-11', 14), '2028-01')
    assert.equal(addMonths('2026-11', 0), '2026-11')
  })

  test('subtrai meses, inclusive virando o ano', ({ assert }) => {
    assert.equal(subtractMonths('2026-03', 1), '2026-02')
    assert.equal(subtractMonths('2026-01', 1), '2025-12')
    assert.equal(subtractMonths('2026-01', 13), '2024-12')
    assert.equal(addMonths('2026-11', -11), '2025-12')
  })

  test('rejeita deslocamento não inteiro e resultado fora do intervalo', ({ assert }) => {
    assert.throws(() => addMonths('2026-11', 1.5), InvalidYearMonthError)
    assert.throws(() => addMonths('0000-01', -1), InvalidYearMonthError)
    assert.throws(() => addMonths('9999-12', 1), InvalidYearMonthError)
    assert.throws(() => addMonths('2026-1', 1), InvalidYearMonthError)
  })

  test('diferença em meses, com sinal', ({ assert }) => {
    assert.equal(diffMonths('2026-01', '2026-01'), 0)
    assert.equal(diffMonths('2026-01', '2026-03'), 2)
    assert.equal(diffMonths('2025-12', '2026-01'), 1)
    assert.equal(diffMonths('2026-11', '2028-06'), 19)
    assert.equal(diffMonths('2026-03', '2026-01'), -2)
  })

  test('compareMonths ordena cronologicamente', ({ assert }) => {
    assert.deepEqual(['2026-10', '2025-12', '2026-02'].sort(compareMonths), [
      '2025-12',
      '2026-02',
      '2026-10',
    ])
    assert.equal(compareMonths('2026-05', '2026-05'), 0)
  })

  test('monthRange lista os meses, inclusive nas pontas', ({ assert }) => {
    assert.deepEqual(monthRange('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02'])
    assert.deepEqual(monthRange('2026-11', '2026-11'), ['2026-11'])
    assert.deepEqual(monthRange('2026-11', '2026-10'), [])
  })
})

test.group('year_month: datas', () => {
  test('mês de uma data', ({ assert }) => {
    assert.equal(monthOfDate('2026-11-27'), '2026-11')
    assert.equal(monthOfDate('2026-01-01'), '2026-01')
    assert.equal(monthOfDate('2028-02-29'), '2028-02')
  })

  test('rejeita data malformada ou inexistente', ({ assert }) => {
    const invalid = [
      '2026-11',
      '2026-13-01',
      '2026-02-30',
      '2027-02-29',
      '2026-04-31',
      '2026-11-00',
      '27/11/2026',
    ]
    for (const value of invalid) {
      assert.throws(() => monthOfDate(value), InvalidYearMonthError)
    }
  })

  test('mês atual vem da data de hoje recebida', ({ assert }) => {
    assert.equal(currentMonth('2026-11-28'), '2026-11')
    assert.equal(currentMonth('2027-01-01'), '2027-01')
  })
})
