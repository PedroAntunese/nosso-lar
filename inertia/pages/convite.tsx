import { Head, router } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Clock, RefreshCw, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import type InvitesController from '#controllers/invites_controller'
import { AppShell, ScreenHeader } from '~/components/app_shell'

type Props = InferPageProps<InvitesController, 'index'>

/** "01:59", "00:07"... */
function clock(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * Segundos que faltam, contados no aparelho a partir do que o servidor disse
 * ao entregar a tela: assim o relógio do aparelho não precisa bater com o do
 * servidor.
 */
function useCountdown(inviteId: number, startSeconds: number) {
  const [left, setLeft] = useState(startSeconds)

  useEffect(() => {
    const deadline = Date.now() + startSeconds * 1000
    setLeft(startSeconds)
    const timer = setInterval(() => {
      setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    }, 250)
    return () => clearInterval(timer)
  }, [inviteId, startSeconds])

  return left
}

export default function Convite(props: Props) {
  return (
    <AppShell>
      <Head title="Convidar parceiro(a)" />
      <ScreenHeader title="Convidar parceiro(a)" backHref="/perfil" />
      {props.full ? <CoupleFull /> : <InviteQr {...props} />}
    </AppShell>
  )
}

function CoupleFull() {
  return (
    <div className="mt-10 flex flex-col items-center rounded-3xl border border-line bg-surface px-6 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand">
        <Users className="size-7" aria-hidden />
      </span>
      <h2 className="mt-5 text-lg font-semibold">O casal já está completo</h2>
      <p className="mt-2 max-w-64 text-sm text-muted">
        Vocês dois já estão no Nosso Lar. Um casal tem no máximo duas pessoas, então não dá para
        gerar outro convite.
      </p>
    </div>
  )
}

function InviteQr({ inviteId, qrSvg, expiresInSeconds }: Extract<Props, { full: false }>) {
  const left = useCountdown(inviteId, expiresInSeconds)
  const expired = left === 0
  const [reloading, setReloading] = useState(false)

  function renew() {
    router.reload({
      onStart: () => setReloading(true),
      onFinish: () => setReloading(false),
    })
  }

  return (
    <div className="flex flex-col items-center">
      <p className="max-w-72 text-center text-sm text-muted">
        Peça ao seu par para apontar a câmera do celular para o QR Code e criar a conta dele.
      </p>

      <div className="relative mt-6 w-full max-w-72 rounded-3xl bg-white p-3">
        <div
          role="img"
          aria-label="QR Code do convite"
          className={`aspect-square w-full transition-opacity [&>svg]:size-full ${
            expired ? 'opacity-10' : ''
          }`}
          // SVG gerado no servidor pela biblioteca `qrcode`, a partir de uma URL nossa.
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
        {expired && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-canvas">
            <Clock className="size-8" aria-hidden />
            <p className="text-lg font-bold">Convite expirado</p>
          </div>
        )}
      </div>

      <p
        className={`mt-6 flex items-center gap-2 text-[34px] leading-none font-bold tracking-tight tabular-nums ${
          expired ? 'text-muted' : ''
        }`}
        role="timer"
        aria-label={expired ? 'Convite expirado' : `Expira em ${clock(left)}`}
      >
        <Clock className="size-6 text-accent" aria-hidden />
        {clock(left)}
      </p>
      <p className="mt-2 text-xs text-muted">Vale por 2 minutos e só pode ser usado uma vez.</p>

      <button
        type="button"
        onClick={renew}
        disabled={reloading}
        className={`mt-8 flex h-14 w-full max-w-72 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-transform hover:scale-[1.02] disabled:opacity-60 ${
          expired
            ? 'bg-brand shadow-[0_8px_32px_-8px_#8b7cff]'
            : 'border border-line bg-surface-2 text-ink'
        }`}
      >
        <RefreshCw className={`size-4 ${reloading ? 'animate-spin' : ''}`} aria-hidden />
        Gerar outro
      </button>
      {!expired && (
        <p className="mt-3 max-w-72 text-center text-xs text-muted">
          Gerar outro invalida este QR Code.
        </p>
      )}
    </div>
  )
}
