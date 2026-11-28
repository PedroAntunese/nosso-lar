import { test } from '@japa/runner'
import {
  cardGradient,
  CARD_COLOR_PRESETS,
  hexToHsl,
  isCardColor,
  LEGACY_CARD_COLORS,
  whiteContrast,
} from '#utils/card_color'

/** As três paradas do gradiente, em HSL. */
function hslStops(gradient: string): { h: number; s: number; l: number }[] {
  return [...gradient.matchAll(/hsl\((\d+) (\d+)% (\d+)%\)/g)].map(([, h, s, l]) => ({
    h: Number(h),
    s: Number(s),
    l: Number(l),
  }))
}

/** Luminosidades (%) das três paradas. */
const stops = (gradient: string) => hslStops(gradient).map((stop) => stop.l)

test.group('Cor do cartão', () => {
  test('aceita só #rrggbb em minúsculas', ({ assert }) => {
    assert.isTrue(isCardColor('#7b68ff'))
    assert.isFalse(isCardColor('#7B68FF'))
    assert.isFalse(isCardColor('violet'))
    assert.isFalse(isCardColor('#fff'))
  })

  test('converte para HSL', ({ assert }) => {
    assert.deepEqual(hexToHsl('#ff0000'), { h: 0, s: 100, l: 50 })
    assert.deepEqual(hexToHsl('#000000'), { h: 0, s: 0, l: 0 })
    assert.equal(Math.round(hexToHsl('#3b82f6').h), 217)
  })

  test('gradiente vai do mais escuro ao mais claro', ({ assert }) => {
    for (const { hex } of CARD_COLOR_PRESETS) {
      const [start, mid, end] = stops(cardGradient(hex))
      assert.isBelow(start, mid, hex)
      assert.isBelow(mid, end, hex)
    }
  })

  test('o início do gradiente sempre deixa o texto branco legível (4,5:1)', ({ assert }) => {
    const colors = ['#ffffff', '#fff7c2', '#ffff00', '#00ff00', '#00ffff', '#000000']
    for (const hex of [...colors, ...CARD_COLOR_PRESETS.map((preset) => preset.hex)]) {
      const [start] = hslStops(cardGradient(hex))
      // As paradas saem arredondadas no CSS: folga de 0,1.
      assert.isAtLeast(whiteContrast(start.h, start.s, start.l), 4.4, hex)
    }
  })

  test('contraste do branco: preto 21:1, branco 1:1', ({ assert }) => {
    assert.closeTo(whiteContrast(0, 0, 0), 21, 0.01)
    assert.closeTo(whiteContrast(0, 0, 100), 1, 0.01)
  })

  test('cor inválida cai na cor padrão', ({ assert }) => {
    assert.equal(cardGradient('violet'), cardGradient('#7b68ff'))
  })

  test('as cores antigas estão entre os atalhos', ({ assert }) => {
    const presets = CARD_COLOR_PRESETS.map((preset) => preset.hex)
    for (const hex of Object.values(LEGACY_CARD_COLORS)) assert.include(presets, hex)
  })
})
