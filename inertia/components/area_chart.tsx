import { Check } from 'lucide-react'
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'

export interface ChartPoint {
  key: string
  label: string
  /** Rótulo longo, para leitor de tela e etiqueta. */
  longLabel: string
  value: number
  /** Texto extra da etiqueta e da tabela de leitor de tela (ex.: "Conferido"). */
  note?: string
}

interface AreaChartProps {
  title: string
  points: ChartPoint[]
  selectedIndex: number
  onSelect: (index: number) => void
  formatValue: (value: number) => string
}

const HEIGHT = 236
const PAD_TOP = 64
const PAD_BOTTOM = 30
const PAD_X = 14

/**
 * Área de uma série só, com base em zero. O ponto selecionado ganha uma coluna
 * em gradiente, um ponto branco e uma etiqueta com o valor. Mouse, toque e
 * setas do teclado escolhem o ponto.
 */
export function AreaChart({ title, points, selectedIndex, onSelect, formatValue }: AreaChartProps) {
  const id = useId().replace(/:/g, '')
  const containerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(360)

  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const n = points.length
  const plotWidth = width - PAD_X * 2
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM
  const baseline = PAD_TOP + plotHeight
  const max = Math.max(...points.map((p) => p.value), 1) * 1.06

  const xs = points.map((_, i) => PAD_X + (n === 1 ? plotWidth / 2 : (i * plotWidth) / (n - 1)))
  const ys = points.map((p) => baseline - (p.value / max) * plotHeight)
  const line = monotonePath(xs, ys)
  const area = n > 0 ? `${line} L${xs[n - 1]},${baseline} L${xs[0]},${baseline} Z` : ''

  const selected = Math.min(Math.max(selectedIndex, 0), n - 1)
  const sx = xs[selected] ?? 0
  const sy = ys[selected] ?? baseline
  const labelStep = Math.ceil(n / 12)

  function indexFromPointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    let nearest = 0
    xs.forEach((value, i) => {
      if (Math.abs(value - x) < Math.abs(xs[nearest] - x)) nearest = i
    })
    return nearest
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: selected - 1,
      ArrowRight: selected + 1,
      Home: 0,
      End: n - 1,
    }
    if (event.key in moves) {
      event.preventDefault()
      onSelect(Math.min(Math.max(moves[event.key], 0), n - 1))
    }
  }

  if (n === 0) {
    return <p className="py-16 text-center text-sm text-muted">Ainda não há meses fechados.</p>
  }

  const tooltipLeft = Math.min(Math.max(sx, 48), width - 48)

  return (
    <div
      ref={containerRef}
      className="relative select-none rounded-2xl outline-none"
      tabIndex={0}
      role="group"
      aria-label={`${title}. Use as setas para trocar o mês. Selecionado: ${points[selected].longLabel}, ${formatValue(points[selected].value)}${points[selected].note ? `, ${points[selected].note.toLowerCase()}` : ''}.`}
      onKeyDown={handleKey}
    >
      <svg
        width={width}
        height={HEIGHT}
        className="block touch-pan-y"
        aria-hidden
        onPointerDown={(event) => onSelect(indexFromPointer(event))}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse' || event.buttons === 1)
            onSelect(indexFromPointer(event))
        }}
      >
        <defs>
          <linearGradient id={`${id}-stroke`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#5b4bff" />
            <stop offset="100%" stopColor="#c4b8ff" />
          </linearGradient>
          <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#8b7cff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b7cff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-column`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#c4b8ff" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#8b7cff" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <line x1={PAD_X} x2={width - PAD_X} y1={baseline} y2={baseline} stroke="#2a2a32" />

        <path d={area} fill={`url(#${id}-fill)`} />
        <rect
          x={sx - 12}
          y={sy}
          width={24}
          height={Math.max(baseline - sy, 0)}
          rx={12}
          fill={`url(#${id}-column)`}
        />
        <path
          d={line}
          fill="none"
          stroke={`url(#${id}-stroke)`}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={sx} cy={sy} r={6} fill="#ffffff" stroke="#0b0b0f" strokeWidth={2} />

        {points.map((point, i) =>
          i % labelStep === 0 || i === selected ? (
            <text
              key={point.key}
              x={xs[i]}
              y={HEIGHT - 8}
              textAnchor="middle"
              className={`text-[11px] ${i === selected ? 'fill-ink font-semibold' : 'fill-muted'}`}
            >
              {point.label}
            </text>
          ) : null
        )}
      </svg>

      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-white px-2.5 py-1 text-center text-xs font-semibold whitespace-nowrap text-canvas tabular-nums shadow-lg transition-[left,top] duration-150"
        style={{ left: tooltipLeft, top: sy - 12 }}
      >
        {formatValue(points[selected].value)}
        {points[selected].note && (
          <span className="flex items-center justify-center gap-1 text-[11px] font-medium text-canvas/70">
            <Check className="size-3" aria-hidden />
            {points[selected].note}
          </span>
        )}
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Valor</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.longLabel}</th>
              <td>{formatValue(point.value)}</td>
              <td>{point.note ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Curva cúbica monotônica (Fritsch–Carlson): suave como a referência, mas sem
 * ultrapassar os pontos, para a curva nunca sugerir um valor que não existiu.
 */
function monotonePath(xs: number[], ys: number[]): string {
  const n = xs.length
  if (n === 0) return ''
  if (n === 1) return `M${xs[0]},${ys[0]}`

  const dx = xs.slice(1).map((x, i) => x - xs[i])
  const slopes = dx.map((d, i) => (ys[i + 1] - ys[i]) / d)
  const tangents = xs.map((_, i) => {
    if (i === 0) return slopes[0]
    if (i === n - 1) return slopes[n - 2]
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2
  })

  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const a = tangents[i] / slopes[i]
    const b = tangents[i + 1] / slopes[i]
    const h = a * a + b * b
    if (h > 9) {
      const t = 3 / Math.sqrt(h)
      tangents[i] = t * a * slopes[i]
      tangents[i + 1] = t * b * slopes[i]
    }
  }

  let d = `M${xs[0]},${ys[0]}`
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3
    d += ` C${xs[i] + third},${ys[i] + tangents[i] * third} ${xs[i + 1] - third},${ys[i + 1] - tangents[i + 1] * third} ${xs[i + 1]},${ys[i + 1]}`
  }
  return d
}
