// Gera os ícones do PWA (public/icons) a partir de um SVG simples no visual do app:
// gradiente da marca (docs/design.md) com uma casa. Uso: node resources/pwa/gerar-icones.mjs
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const out = fileURLToPath(new URL('../../public/icons/', import.meta.url))

/**
 * `scale` encolhe a casa no centro. O ícone "maskable" usa a casa menor, para caber
 * na zona segura (círculo de 80%) que o Android recorta; os demais usam o ícone cheio.
 */
function svg({ rounded, scale }) {
  const radius = rounded ? 112 : 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5b4bff"/>
      <stop offset="0.55" stop-color="#8b7cff"/>
      <stop offset="1" stop-color="#c4b8ff"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#brand)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="#0b0b0f">
    <path d="M256 112 118 226v168a22 22 0 0 0 22 22h82V320h68v96h82a22 22 0 0 0 22-22V226Z"/>
    <path d="M256 84 76 228l24 30 156-124 156 124 24-30Z"/>
  </g>
</svg>`
}

const files = [
  { name: 'icon-192.png', size: 192, rounded: true, scale: 0.92 },
  { name: 'icon-512.png', size: 512, rounded: true, scale: 0.92 },
  { name: 'icon-maskable-512.png', size: 512, rounded: false, scale: 0.68 },
  // iOS aplica o próprio recorte, então o ícone vai sem cantos arredondados.
  { name: 'apple-touch-icon.png', size: 180, rounded: false, scale: 0.8 },
]

await mkdir(out, { recursive: true })
for (const { name, size, rounded, scale } of files) {
  await sharp(Buffer.from(svg({ rounded, scale })))
    .resize(size, size)
    .png()
    .toFile(out + name)
  console.log('gerado', name)
}
