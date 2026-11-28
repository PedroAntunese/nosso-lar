import { CircleCheck } from 'lucide-react'
import type { DemoAccount } from '../../app/services/demo_data'
import { formatBRL, monthShort } from '~/lib/format'

const GRADIENTS: Record<DemoAccount['color'], string> = {
  violet: 'bg-card-violet',
  emerald: 'bg-card-emerald',
  blue: 'bg-card-blue',
}

export function AccountCard({
  account,
  className = '',
}: {
  account: DemoAccount
  className?: string
}) {
  return (
    <article
      className={`relative isolate flex h-44 flex-col overflow-hidden rounded-3xl p-5 text-white ${GRADIENTS[account.color]} ${className}`}
    >
      {/* Brilho decorativo */}
      <div
        aria-hidden
        className="absolute -right-10 -top-16 -z-10 size-48 rounded-full bg-white/15 blur-2xl"
      />
      <div aria-hidden className="absolute right-5 top-5 flex">
        <span className="size-6 rounded-full bg-white/80" />
        <span className="-ml-2.5 size-6 rounded-full bg-white/45" />
      </div>

      <p className="text-xs font-medium text-white/80">{account.name}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">
        {formatBRL(account.balanceCents)}
      </p>

      <div className="mt-auto flex items-end justify-between text-xs">
        <span className="font-medium text-white/85">{account.institution}</span>
        <span className="flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-1 font-medium">
          <CircleCheck className="size-3.5" aria-hidden />
          {monthShort(account.lastClosedMonth)} fechado
        </span>
      </div>
    </article>
  )
}
