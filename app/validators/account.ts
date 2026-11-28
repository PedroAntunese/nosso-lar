import vine from '@vinejs/vine'
import { CARD_COLOR_PATTERN } from '#utils/card_color'
import { parseBRL } from '#utils/money'
import { brlAmountRule, yearMonthRule } from '#validators/rules'

/**
 * Criar e editar conta. `openingBalance` (reais, `1.234,56`) e `trackingSince`
 * (`AAAA-MM`) são opcionais: ao criar valem 0 e o mês atual; ao editar, se a
 * conta tem mês fechado, a tela não os envia (D21).
 */
export const accountValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(2).maxLength(40),
    institution: vine.string().trim().maxLength(60).optional(),
    color: vine.string().trim().toLowerCase().regex(CARD_COLOR_PATTERN),
    openingBalance: vine
      .string()
      .trim()
      .use(brlAmountRule({ min: 0 }))
      .optional()
      .transform((value) => parseBRL(value)),
    trackingSince: vine.string().trim().use(yearMonthRule()).optional(),
  })
)
