import { Head, Link } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Heart, LogOut, QrCode } from 'lucide-react'
import type ProfileController from '#controllers/profile_controller'
import { AppShell, ScreenHeader, SectionHeader } from '~/components/app_shell'
import { monthLabel } from '~/lib/format'
import { clearOfflinePages } from '~/lib/offline'

type Props = InferPageProps<ProfileController, 'show'>

/** `2026-11-28` -> `nov/2026`. */
const since = (isoDate: string) => monthLabel(isoDate.slice(0, 7))

/** Meu perfil: você, o seu par (ou o convite) e sair. Aberto pelos avatares do painel. */
export default function Perfil({ me, partner }: Props) {
  return (
    <AppShell>
      <Head title="Meu perfil" />
      <ScreenHeader title="Meu perfil" backHref="/" />

      <section aria-label="Você" className="flex flex-col items-center text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-brand text-2xl font-bold">
          {me.initials}
        </span>
        <h2 className="mt-4 text-lg font-semibold">{me.fullName ?? me.email}</h2>
        <p className="mt-0.5 text-sm text-muted">{me.email}</p>
        <p className="mt-1 text-xs text-muted">No Nosso Lar desde {since(me.memberSince)}</p>
      </section>

      <section id="seu-par" aria-label="Seu par" className="mt-8 scroll-mt-6">
        <SectionHeader title="Seu par" />
        {partner ? (
          <div className="flex items-center gap-4 rounded-2xl bg-surface p-4">
            <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2 text-lg font-bold text-accent-soft">
              {partner.initials}
              <span className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-brand">
                <Heart className="size-3" fill="currentColor" aria-hidden />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">
                {partner.fullName ?? partner.email}
              </p>
              <p className="truncate text-sm text-muted">{partner.email}</p>
              <p className="mt-1 text-xs text-muted">No casal desde {since(partner.memberSince)}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line p-5 text-center">
            <p className="text-sm font-semibold">Seu par ainda não entrou</p>
            <p className="mx-auto mt-1 max-w-64 text-xs text-muted">
              Gere um QR Code para seu par criar a conta e entrar no casal. Assim vocês veem e
              lançam tudo juntos.
            </p>
            <Link
              href="/convite"
              data-needs-online
              className="mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02]"
            >
              <QrCode className="size-4" aria-hidden />
              Convidar parceiro(a)
            </Link>
          </div>
        )}
      </section>

      <section aria-label="Sessão" className="mt-8">
        <Link
          href="/sair"
          method="post"
          as="button"
          data-needs-online
          onClick={() => void clearOfflinePages()}
          className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-2"
        >
          <LogOut className="size-4 text-muted" aria-hidden />
          Sair
        </Link>
      </section>
    </AppShell>
  )
}
