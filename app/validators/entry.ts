import vine from '@vinejs/vine'
import { parseBRL } from '#utils/money'
import { brlAmountRule, isoDateRule } from '#validators/rules'

const ENTRY_TYPES = ['deposit', 'yield', 'withdrawal'] as const

const fields = {
  type: vine.enum(ENTRY_TYPES),
  amount: vine
    .string()
    .trim()
    .use(brlAmountRule({ min: 1 }))
    .transform((value) => parseBRL(value)),
  occurredOn: vine.string().trim().use(isoDateRule()),
  note: vine.string().trim().maxLength(120).optional(),
}

/** Novo lançamento: valor em reais (`1.234,56`) vira centavos inteiros. */
export const createEntryValidator = vine.compile(
  vine.object({ accountId: vine.number().withoutDecimals().positive(), ...fields })
)

/** Editar: a conta do lançamento não muda. */
export const updateEntryValidator = vine.compile(vine.object(fields))
