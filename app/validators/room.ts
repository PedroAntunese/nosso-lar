import vine from '@vinejs/vine'
import { InvalidMoneyError, parseBRL } from '#utils/money'

/** Maior valor aceito: R$ 99.999.999,99. */
const MAX_CENTS = 9_999_999_999

/** Valor em reais no formato brasileiro (`1.234,56`), maior que zero. */
const brlRule = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string') return
  try {
    const cents = parseBRL(value)
    if (cents <= 0 || cents > MAX_CENTS) {
      field.report('Informe um valor maior que zero, como 1.299,90.', 'brl', field)
    }
  } catch (error) {
    if (!(error instanceof InvalidMoneyError)) throw error
    field.report('Informe um valor em reais, como 1.299,90.', 'brl', field)
  }
})

// O Vine chama `transform` também com `null` quando o campo é `nullable()`.
const money = () =>
  vine
    .string()
    .trim()
    .use(brlRule())
    .transform((value) => (typeof value === 'string' ? parseBRL(value) : value))

/** Texto que não pode ficar em branco: depois do `trim()`, "   " é igual a vazio. */
const filledRule = vine.createRule((value, _options, field) => {
  if (typeof value === 'string' && value.length === 0) {
    field.report('Preencha o campo {{ field }}.', 'required', field)
  }
})

const optionalUrl = () =>
  vine
    .string()
    .trim()
    .url({ require_protocol: true, protocols: ['http', 'https'] })
    .maxLength(500)

export const roomValidator = vine.compile(
  vine.object({
    name: vine.string().trim().use(filledRule()).maxLength(60),
  })
)

export const roomItemValidator = vine.compile(
  vine.object({
    name: vine.string().trim().use(filledRule()).maxLength(100),
    kind: vine.enum(['product', 'service'] as const),
    priority: vine.enum(['high', 'medium', 'low'] as const),
    productUrl: optionalUrl().nullable().optional(),
    amount: money().nullable().optional(),
  })
)

export const quoteValidator = vine.compile(
  vine.object({
    supplier: vine.string().trim().use(filledRule()).maxLength(80),
    amount: money(),
    url: optionalUrl().nullable().optional(),
    note: vine.string().trim().maxLength(200).nullable().optional(),
  })
)

export const purchaseValidator = vine.compile(
  vine.object({
    quoteId: vine.number().withoutDecimals().positive().nullable().optional(),
  })
)
