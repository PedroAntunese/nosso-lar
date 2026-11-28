import vine from '@vinejs/vine'
import { parseBRL } from '#utils/money'
import { brlAmountRule } from '#validators/rules'

/** Saldo que o casal leu no app do banco: reais (`1.234,56`) viram centavos inteiros. */
export const closeMonthValidator = vine.compile(
  vine.object({
    reportedBalance: vine
      .string()
      .trim()
      .use(brlAmountRule({ min: 0 }))
      .transform((value) => parseBRL(value)),
  })
)
