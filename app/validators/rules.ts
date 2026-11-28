import vine from '@vinejs/vine'
import { InvalidMoneyError, parseBRL } from '#utils/money'
import { InvalidYearMonthError, isYearMonth, monthOfDate } from '#utils/year_month'

/**
 * Valor em reais no formato brasileiro (`1.234,56`). Use junto de
 * `.transform(parseBRL)` para receber centavos inteiros (D06).
 * `min` é o menor valor aceito, em centavos.
 */
export const brlAmountRule = vine.createRule((value, options: { min: number }, field) => {
  if (typeof value !== 'string') return

  let cents: number
  try {
    cents = parseBRL(value)
  } catch (error) {
    if (error instanceof InvalidMoneyError) {
      field.report('Informe um valor válido, como 1.234,56.', 'brlAmount', field)
      return
    }
    throw error
  }

  if (cents < options.min) {
    field.report(
      options.min > 0 ? 'O valor deve ser maior que zero.' : 'O valor não pode ser negativo.',
      'brlAmount',
      field
    )
  }
})

/** Mês no formato `AAAA-MM`. */
export const yearMonthRule = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string') return
  if (!isYearMonth(value)) {
    field.report('Informe o mês no formato AAAA-MM.', 'yearMonth', field)
  }
})

/** Dia no formato `AAAA-MM-DD`, existente no calendário. */
export const isoDateRule = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string') return
  try {
    monthOfDate(value)
  } catch (error) {
    if (error instanceof InvalidYearMonthError) {
      field.report('Informe uma data válida.', 'isoDate', field)
      return
    }
    throw error
  }
})
