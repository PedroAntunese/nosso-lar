/** Arte abstrata de anéis em gradiente, no topo das telas de visitante. */
export function RingArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 390 440"
      className={`pointer-events-none absolute inset-x-0 top-0 w-full ${className}`}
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
