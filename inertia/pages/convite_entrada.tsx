import { Head, Link, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { LogOut, QrCode } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import type InvitesController from '#controllers/invites_controller'
import { FormField } from '~/components/form_field'
import { GuestShell } from '~/components/guest_shell'

type Props = InferPageProps<InvitesController, 'show'>

export default function ConviteEntrada(props: Props) {
  return (
    <GuestShell compactArt>
      <Head title="Convite" />
      <div className="relative mt-auto px-7 pt-56 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        {props.state === 'ready' && (
          <JoinForm token={props.token} inviterName={props.inviterName} />
        )}
        {props.state === 'refused' && (
          <Notice title="Este convite não vale">
            <p role="alert" data-reason={props.reason}>
              {props.message}
            </p>
            <Link
              href="/entrar"
              className="mt-8 flex h-14 items-center justify-center rounded-full border border-line bg-surface-2 text-[15px] text-ink font-semibold"
            >
              Já tenho conta
            </Link>
          </Notice>
        )}
        {props.state === 'logged_in' && (
          <Notice title="Você já está logado">
            <p>
              Convites são para quem ainda não tem conta. Saia da sua conta e abra o QR Code de novo
              para entrar por este convite.
            </p>
            <Link
              href="/sair"
              method="post"
              as="button"
              className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-[15px] text-ink font-semibold shadow-[0_8px_32px_-8px_#8b7cff]"
            >
              <LogOut className="size-4" aria-hidden />
              Sair
            </Link>
            <Link
              href="/"
              className="mt-3 flex h-12 items-center justify-center text-sm font-semibold text-accent hover:underline"
            >
              Voltar ao painel
            </Link>
          </Notice>
        )}
      </div>
    </GuestShell>
  )
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <span className="flex size-14 items-center justify-center rounded-full bg-brand">
        <QrCode className="size-6" aria-hidden />
      </span>
      <h1 className="mt-5 text-[28px] leading-snug font-bold tracking-tight">{title}</h1>
      <div className="mt-2 text-[15px] font-medium text-ink/80">{children}</div>
    </div>
  )
}

function JoinForm({ token, inviterName }: { token: string; inviterName: string }) {
  const { data, setData, post, processing, errors } = useForm({
    fullName: '',
    email: '',
    password: '',
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    post(`/convite/${encodeURIComponent(token)}`)
  }

  return (
    <>
      <h1 className="text-[28px] leading-snug font-bold tracking-tight">
        Você foi convidado(a) para o casal de {inviterName}
      </h1>
      <p className="mt-2 text-[15px] font-medium text-ink/80">
        Crie a sua conta para entrar no casal.
      </p>

      <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
        <FormField
          label="Nome"
          name="fullName"
          autoComplete="name"
          value={data.fullName}
          onChange={(value) => setData('fullName', value)}
          error={errors.fullName}
        />
        <FormField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={data.email}
          onChange={(value) => setData('email', value)}
          error={errors.email}
        />
        <FormField
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          value={data.password}
          onChange={(value) => setData('password', value)}
          error={errors.password}
        />
        <p className="-mt-2 text-xs text-muted">Pelo menos 8 caracteres.</p>

        <button
          type="submit"
          disabled={processing}
          className="mt-2 h-14 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {processing ? 'Entrando…' : 'Entrar no casal'}
        </button>
      </form>
    </>
  )
}
