import { Head, Link, useForm } from '@inertiajs/react'
import type { FormEvent } from 'react'
import { FormField } from '~/components/form_field'
import { GuestShell } from '~/components/guest_shell'

export default function Cadastro() {
  const { data, setData, post, processing, errors } = useForm({
    fullName: '',
    email: '',
    password: '',
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    post('/cadastro')
  }

  return (
    <GuestShell compactArt>
      <Head title="Criar conta" />

      <div className="relative mt-auto px-7 pt-56 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        <h1 className="text-[28px] leading-snug font-bold tracking-tight">Criar conta</h1>
        <p className="mt-2 text-[15px] font-medium text-ink/80">
          Você cria o casal agora e convida seu par depois.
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
            {processing ? 'Criando…' : 'Criar conta'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Já tenho conta.{' '}
          <Link href="/entrar" className="font-semibold text-accent hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </GuestShell>
  )
}
