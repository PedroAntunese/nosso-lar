import { test } from '@japa/runner'
import { projectGoal } from '#services/goal_projection'
import { InvalidMoneyError } from '#utils/money'

const NOW = '2026-11'

function byDate(targetCents: number, investedCents: number, targetMonth: string) {
  return projectGoal({
    mode: 'by_date',
    targetCents,
    investedCents,
    targetMonth,
    currentMonth: NOW,
  })
}

function byAmount(targetCents: number, investedCents: number, monthlyAmountCents: number) {
  return projectGoal({
    mode: 'by_monthly_amount',
    targetCents,
    investedCents,
    monthlyAmountCents,
    currentMonth: NOW,
  })
}

test.group('goal_projection: por data-alvo', () => {
  test('divide a falta pelos meses restantes, contando o mês atual e o alvo', ({ assert }) => {
    // nov/2026 a jun/2028 inclusive = 20 meses
    const result = byDate(130_000_00, 30_000_00, '2028-06')
    assert.equal(result.status, 'on_track')
    assert.equal(result.remainingCents, 100_000_00)
    assert.equal(result.monthsLeft, 20)
    assert.equal(result.monthlyNeededCents, 5_000_00)
    assert.equal(result.percent, 23)
  })

  test('divisão com resto arredonda para cima, em centavos', ({ assert }) => {
    // 100,00 em 3 meses = 33,333… -> 33,34
    const result = byDate(100_00, 0, '2027-01')
    assert.equal(result.monthsLeft, 3)
    assert.equal(result.monthlyNeededCents, 33_34)
    // 3 × 33,34 passa da falta, nunca fica aquém
    assert.isAtLeast(3 * result.monthlyNeededCents!, result.remainingCents)
  })

  test('data no mês atual: um mês, e a falta inteira vai nele', ({ assert }) => {
    const result = byDate(10_000_00, 4_000_00, NOW)
    assert.equal(result.status, 'on_track')
    assert.equal(result.monthsLeft, 1)
    assert.equal(result.monthlyNeededCents, 6_000_00)
  })

  test('data vencida com falta gera aviso e não calcula valor por mês', ({ assert }) => {
    const result = byDate(10_000_00, 4_000_00, '2026-10')
    assert.equal(result.status, 'overdue')
    assert.equal(result.monthsLeft, 0)
    assert.isNull(result.monthlyNeededCents)
    assert.equal(result.remainingCents, 6_000_00)
  })

  test('falta zero: meta atingida, nada a guardar, mesmo com data vencida', ({ assert }) => {
    for (const month of ['2028-06', NOW, '2026-01']) {
      const result = byDate(10_000_00, 10_000_00, month)
      assert.equal(result.status, 'achieved', month)
      assert.equal(result.remainingCents, 0)
      assert.equal(result.monthlyNeededCents, 0)
      assert.equal(result.percent, 100)
    }
  })

  test('já investido acima da meta: atingida, falta nunca negativa', ({ assert }) => {
    const result = byDate(10_000_00, 12_000_00, '2027-06')
    assert.equal(result.status, 'achieved')
    assert.equal(result.remainingCents, 0)
    assert.equal(result.percent, 100)
  })
})

test.group('goal_projection: por valor mensal', () => {
  test('meses necessários = ⌈falta ÷ valor mensal⌉ e mês previsto', ({ assert }) => {
    // falta 100.000,00 a 4.000,00 por mês = 25 meses: nov/2026 + 24 = nov/2028
    const result = byAmount(130_000_00, 30_000_00, 4_000_00)
    assert.equal(result.status, 'on_track')
    assert.equal(result.monthsNeeded, 25)
    assert.equal(result.projectedMonth, '2028-11')
    assert.isNull(result.monthlyNeededCents)
  })

  test('divisão com resto sobe para o próximo mês', ({ assert }) => {
    // 10.000 a 3.000 = 3,33 -> 4 meses: nov, dez, jan, fev
    const result = byAmount(10_000_00, 0, 3_000_00)
    assert.equal(result.monthsNeeded, 4)
    assert.equal(result.projectedMonth, '2027-02')
  })

  test('valor mensal maior que a falta: um mês, o próprio mês atual', ({ assert }) => {
    const result = byAmount(10_000_00, 9_500_00, 2_000_00)
    assert.equal(result.monthsNeeded, 1)
    assert.equal(result.projectedMonth, NOW)
  })

  test('valor mensal exatamente igual à falta: um mês', ({ assert }) => {
    const result = byAmount(10_000_00, 8_000_00, 2_000_00)
    assert.equal(result.monthsNeeded, 1)
    assert.equal(result.projectedMonth, NOW)
  })

  test('falta zero: atingida, sem mês previsto', ({ assert }) => {
    const result = byAmount(10_000_00, 10_000_00, 2_000_00)
    assert.equal(result.status, 'achieved')
    assert.equal(result.monthsNeeded, 0)
    assert.isNull(result.projectedMonth)
    assert.equal(result.percent, 100)
  })

  test('a projeção vira o ano', ({ assert }) => {
    const result = byAmount(10_000_00, 0, 1_000_00)
    assert.equal(result.monthsNeeded, 10)
    assert.equal(result.projectedMonth, '2027-08')
  })
})

test.group('goal_projection: percentual e entradas inválidas', () => {
  test('percentual é inteiro, arredondado para baixo, e só chega a 100 ao atingir', ({
    assert,
  }) => {
    assert.equal(byDate(100_00, 0, '2027-01').percent, 0)
    assert.equal(byDate(300_00, 100_00, '2027-01').percent, 33)
    assert.equal(byDate(200_00, 199_00, '2027-01').percent, 99)
    assert.equal(byDate(200_00, 200_00, '2027-01').percent, 100)
  })

  test('rejeita meta zero, saldo negativo, valor mensal zero e dinheiro não inteiro', ({
    assert,
  }) => {
    assert.throws(() => byDate(0, 0, '2027-01'), InvalidMoneyError)
    assert.throws(() => byDate(100_00, -1, '2027-01'), InvalidMoneyError)
    assert.throws(() => byAmount(100_00, 0, 0), InvalidMoneyError)
    assert.throws(() => byDate(100.5, 0, '2027-01'), InvalidMoneyError)
  })
})
