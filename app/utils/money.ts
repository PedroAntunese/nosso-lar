/**
 * Dinheiro em centavos inteiros (decisão D06).
 *
 * Todo valor monetário do app é um `number` inteiro de centavos. Nada aqui usa
 * aritmética de ponto flutuante sobre reais: a conversão de texto é feita
 * dígito a dígito.
 */

export type Cents = number

export class InvalidMoneyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidMoneyError'
  }
}

export function isCents(value: unknown): value is Cents {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

/**
 * Garante que o valor é um inteiro seguro de centavos. `label` entra na
 * mensagem de erro para identificar o campo.
 */
export function assertCents(value: unknown, label = 'valor'): asserts value is Cents {
  if (!isCents(value)) {
    throw new InvalidMoneyError(
      `${label} deve ser um inteiro de centavos, recebido: ${String(value)}`
    )
  }
}

export function sumCents(values: readonly Cents[]): Cents {
  let total = 0
  for (const value of values) {
    assertCents(value)
    total += value
  }
  assertCents(total, 'soma')
  return total
}

/**
 * Lê um valor em reais no formato brasileiro e devolve centavos.
 *
 * Aceita: "1.234,56", "1234,56", "R$ 1.234,56", "10", "0,5", "-3,00".
 * Rejeita: mais de 2 casas decimais, ponto como separador decimal ("12.50"),
 * separador de milhar mal posicionado e texto vazio.
 */
export function parseBRL(input: string): Cents {
  // `\s` também cobre o espaço não separável (U+00A0) que o Intl coloca após "R$".
  const cleaned = input.replace(/R\$/g, '').replace(/\s/g, '')

  const match = /^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(cleaned)
  if (!match) {
    throw new InvalidMoneyError(`valor em reais inválido: "${input}"`)
  }

  const [, sign, reaisPart, centsPart = ''] = match
  const reais = Number(reaisPart.replace(/\./g, ''))
  const cents = Number(centsPart.padEnd(2, '0'))
  const total = reais * 100 + cents

  if (!Number.isSafeInteger(total)) {
    throw new InvalidMoneyError(`valor em reais grande demais: "${input}"`)
  }

  return sign === '-' && total !== 0 ? -total : total
}

/**
 * Formata centavos como reais: 123456 -> "R$ 1.234,56", -5 -> "-R$ 0,05".
 * Formatação manual (sem Intl) para sair igual em qualquer ambiente.
 */
export function formatBRL(value: Cents): string {
  assertCents(value)
  const abs = Math.abs(value)
  const reais = Math.floor(abs / 100)
  const cents = abs % 100
  const reaisText = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const sign = value < 0 ? '-' : ''
  return `${sign}R$ ${reaisText},${String(cents).padStart(2, '0')}`
}
