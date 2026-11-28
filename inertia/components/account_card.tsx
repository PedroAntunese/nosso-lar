import { Link } from '@inertiajs/react'
import { CircleCheck, CircleDashed } from 'lucide-react'
import type { CSSProperties } from 'react'
import { cardGradient } from '../../app/utils/card_color'
import type { AccountCardData } from '../../app/utils/view_types'
import { formatBRL, monthShort } from '~/lib/format'

/** Fundo em gradiente a partir da cor da conta (cartão, bolinhas de conta nas listas). */
export function accountGradientStyle(color: string): CSSProperties {
  return { backgroundImage: cardGradient(color) }
}

export function AccountCard({
  account,
  className = '',
  href,
}: {
  account: Pick<AccountCardData, 'name' | 'institution' | 'color' | 'balanceCents'> & {
    lastClosedMonth?: string | null
  }
  className?: string
  /** Se informado, o cartão inteiro vira um link (detalhe da conta). */
  href?: string
}) {
  const content = (
    <>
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

      <div className="mt-auto flex items-end justify-between gap-2 text-xs">
        <span className="min-w-0 truncate font-medium text-white/85">{account.institution}</span>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/20 px-2.5 py-1 font-medium">
          {account.lastClosedMonth ? (
            <>
              <CircleCheck className="size-3.5" aria-hidden />
              {monthShort(account.lastClosedMonth)} fechado
            </>
          ) : (
            <>
              <CircleDashed className="size-3.5" aria-hidden />
              Nenhum mês fechado
            </>
          )}
        </span>
      </div>
    </>
  )

  const classes = `relative isolate flex h-44 flex-col overflow-hidden rounded-3xl p-5 text-white ${className}`
  const style = accountGradientStyle(account.color)

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        style={style}
        aria-label={`${account.name}: ver detalhes`}
      >
        {content}
      </Link>
    )
  }
  return (
    <article className={classes} style={style}>
      {content}
    </article>
  )
}
