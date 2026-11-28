/**
 * Cor do cartão de conta: qualquer cor `#rrggbb`, escolhida no seletor de cor. O cartão
 * desenha um gradiente a partir dela (mais escuro à esquerda, onde fica o texto branco,
 * mais claro à direita), no mesmo estilo dos três gradientes originais.
 *
 * Funções puras: usadas no servidor (validação) e nas telas (desenho do cartão).
 */

/** Cor guardada no banco, sempre minúscula: `#7b68ff`. */
export type CardColor = string

export const CARD_COLOR_PATTERN = /^#[0-9a-f]{6}$/

/** Atalhos do seletor. Os três primeiros são as cores antigas (violet, emerald, blue). */
export const CARD_COLOR_PRESETS: readonly { name: string; hex: CardColor }[] = [
  { name: 'Violeta', hex: '#7b68ff' },
  { name: 'Esmeralda', hex: '#23a776' },
  { name: 'Azul', hex: '#3b82f6' },
  { name: 'Rosa', hex: '#ec4899' },
  { name: 'Laranja', hex: '#f97316' },
  { name: 'Grafite', hex: '#64748b' },
]

export const DEFAULT_CARD_COLOR: CardColor = '#7b68ff'

/** Nomes antigos (antes da cor livre) e a cor equivalente. Usado na migração. */
export const LEGACY_CARD_COLORS: Record<'violet' | 'emerald' | 'blue', CardColor> = {
  violet: '#7b68ff',
  emerald: '#23a776',
  blue: '#3b82f6',
}

export function isCardColor(value: unknown): value is CardColor {
  return typeof value === 'string' && CARD_COLOR_PATTERN.test(value)
}

/** `#rrggbb` -> matiz (0–360), saturação e luminosidade (0–100). */
export function hexToHsl(hex: CardColor): { h: number; s: number; l: number } {
  const n = Number.parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l: l * 100 }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h: number
  if (max === r) h = ((g - b) / d) % 6
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 }
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const hsl = (h: number, s: number, l: number) =>
  `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`

/** Luminância relativa (WCAG) de uma cor HSL, de 0 (preto) a 1 (branco). */
export function luminance(h: number, s: number, l: number): number {
  const sat = s / 100
  const light = l / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = sat * Math.min(light, 1 - light)
  const channel = (n: number) => {
    const c = light - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4)
}

/** Contraste do texto branco sobre a cor (WCAG): 4,5 ou mais é legível. */
export function whiteContrast(h: number, s: number, l: number): number {
  return 1.05 / (luminance(h, s, l) + 0.05)
}

/**
 * Gradiente do cartão (`background-image`): início mais escuro e um pouco menos saturado,
 * meio na cor escolhida, fim mais claro. O início escurece o quanto for preciso para o texto
 * branco ter contraste 4,5:1, seja qual for a cor. Cor inválida cai na cor padrão.
 */
export function cardGradient(color: string): string {
  const { h, s, l } = hexToHsl(isCardColor(color) ? color : DEFAULT_CARD_COLOR)
  const mid = clamp(l, 22, 72)
  const startSat = s * 0.86
  let start = clamp(mid - 12, 12, 60)
  while (start > 12 && whiteContrast(h, startSat, start) < 4.5) start -= 1
  const end = clamp(mid + 18, 40, 90)
  return `linear-gradient(125deg, ${hsl(h, startSat, start)} 0%, ${hsl(h, s, mid)} 50%, ${hsl(h, s, end)} 100%)`
}
