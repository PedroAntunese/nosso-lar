import vine from '@vinejs/vine'
import { parseBRL } from '#utils/money'
import { diffMonths } from '#utils/year_month'
import { brlAmountRule, yearMonthRule } from '#validators/rules'

/** Maior valor aceito para meta e valor mensal: R$ 100 milhões, em centavos. */
export const MAX_GOAL_CENTS = 100_000_000_00

const maxBrlRule = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string') return
  try {
    if (parseBRL(value) >= MAX_GOAL_CENTS) {
      field.report('O valor deve ser menor que R$ 100 milhões.', 'maxBrl', field)
    }
  } catch {
    // Formato inválido: quem avisa é `brlAmountRule`.
  }
})

/** Mês-alvo entre 2000-01 e 2100-12: evita datas absurdas por engano de digitação. */
const goalMonthRule = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return
  if (diffMonths('2000-01', value) < 0 || diffMonths(value, '2100-12') < 0) {
    field.report('Informe um mês entre 2000 e 2100.', 'goalMonth', field)
  }
})

/**
 * Salvar a meta (D16). `targetMonth` vale só no modo por data-alvo e
 * `monthlyAmount` só no modo por valor mensal: o campo do outro modo é ignorado.
 * Valores em reais (`1.234,56`) viram centavos inteiros.
 */
export const goalValidator = vine.compile(
  vine.object({
    target: vine
      .string()
      .trim()
      .use(brlAmountRule({ min: 1 }))
      .use(maxBrlRule())
      .transform((value) => parseBRL(value)),
    mode: vine.enum(['by_date', 'by_monthly_amount'] as const),
    targetMonth: vine
      .string()
      .trim()
      .use(yearMonthRule())
      .use(goalMonthRule())
      .optional()
      .requiredWhen('mode', '=', 'by_date'),
    monthlyAmount: vine
      .string()
      .trim()
      .use(brlAmountRule({ min: 1 }))
      .use(maxBrlRule())
      .optional()
      .requiredWhen('mode', '=', 'by_monthly_amount')
      .transform((value) => parseBRL(value)),
  })
)
