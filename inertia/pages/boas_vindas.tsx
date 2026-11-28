import { Head, Link } from '@inertiajs/react'
import { ChevronRight } from 'lucide-react'

export default function BoasVindas() {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-canvas md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-[40px] md:border md:border-line">
      <Head title="Boas-vindas" />

      <RingArt />

      <div className="relative mt-auto px-7 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        <h1 className="text-[28px] leading-snug font-bold tracking-tight">
          O jeito mais simples de juntar para o nosso lar
        </h1>
        <p className="mt-3 text-sm text-muted">
          Contas, aportes, meta e cômodos do apartamento, num só lugar para vocês dois.
        </p>

        <div className="mt-10 flex items-center justify-between">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-1.5 w-4 rounded-full bg-ink" />
            <span className="size-1.5 rounded-full bg-line" />
            <span className="size-1.5 rounded-full bg-line" />
          </div>
          <Link
            href="/"
            aria-label="Começar"
            className="flex size-16 items-center justify-center rounded-full bg-brand shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-105"
          >
            <ChevronRight className="size-6" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  )
}

/** Arte abstrata de anéis em gradiente, no topo da tela. */
function RingArt() {
  return (
    <svg
      viewBox="0 0 390 440"
      className="pointer-events-none absolute inset-x-0 top-0 w-full"
      aria-hidden
    >
      <defs>
        <linearGradient id="ring-a" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#2b21c9" />
          <stop offset="55%" stopColor="#5b4bff" />
          <stop offset="100%" stopColor="#c4b8ff" />
        </linearGradient>
        <linearGradient id="ring-b" x1="1" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#c4b8ff" />
          <stop offset="100%" stopColor="#4b3cf0" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0%" stopColor="#5b4bff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#5b4bff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="60%" stopColor="#0b0b0f" stopOpacity="0" />
          <stop offset="100%" stopColor="#0b0b0f" />
        </linearGradient>
      </defs>
      <circle cx="210" cy="190" r="200" fill="url(#glow)" />
      <circle cx="120" cy="90" r="190" fill="none" stroke="url(#ring-a)" strokeWidth="58" />
      <circle cx="360" cy="330" r="150" fill="none" stroke="url(#ring-b)" strokeWidth="46" />
      <rect width="390" height="440" fill="url(#fade)" />
    </svg>
  )
}
