import { Link, usePage } from '@inertiajs/react'
import type { SharedProps } from '@adonisjs/inertia/types'
import { UserPlus } from 'lucide-react'

/**
 * Avatares do casal no topo do painel. O primeiro é você e abre "Meu perfil"; o segundo é
 * o seu par (iniciais) e abre o perfil dele, na mesma tela. Se o par ainda não entrou, o
 * segundo vira o atalho para convidar.
 */
export function CoupleAvatars() {
  const { user, couple } = usePage<SharedProps>().props
  if (!user) return null
  const partner = couple?.partner ?? null

  return (
    <div className="flex pt-1">
      <Link
        href="/perfil"
        aria-label="Meu perfil"
        title="Meu perfil"
        className="relative z-10 flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-brand text-sm font-bold"
      >
        {user.initials}
      </Link>
      {partner ? (
        <Link
          href="/perfil#seu-par"
          aria-label={`Perfil de ${partner.fullName ?? 'seu par'}`}
          title={`Perfil de ${partner.fullName ?? 'seu par'}`}
          className="-ml-3 flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-surface-2 text-sm font-bold text-accent-soft"
        >
          {partner.initials}
        </Link>
      ) : (
        <Link
          href="/perfil#seu-par"
          aria-label="Seu par ainda não entrou: convidar"
          title="Convidar seu par"
          className="-ml-3 flex size-11 items-center justify-center rounded-full border-2 border-dashed border-line bg-canvas text-muted hover:text-ink"
        >
          <UserPlus className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  )
}
