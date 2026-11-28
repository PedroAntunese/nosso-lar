import vine from '@vinejs/vine'
import { parseBRL } from '#utils/money'
import { brlAmountRule, yearMonthRule } from '#validators/rules'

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

/** Fechar várias contas de uma vez: uma linha por conta, cada uma com o mês e o saldo do banco. */
export const batchCloseValidator = vine.compile(
  vine.object({
    items: vine
      .array(
        vine.object({
          accountId: vine.number().withoutDecimals().positive(),
          month: vine.string().trim().use(yearMonthRule()),
          reportedBalance: vine
            .string()
            .trim()
            .use(brlAmountRule({ min: 0 }))
            .transform((value) => parseBRL(value)),
        })
      )
      .minLength(1)
      .maxLength(50)
      .distinct('accountId'),
  })
)
