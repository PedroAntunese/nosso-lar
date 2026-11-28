import { Head, Link, useForm } from '@inertiajs/react'
import type { FormEvent } from 'react'
import { FormField } from '~/components/form_field'
import { GuestShell } from '~/components/guest_shell'

export default function Entrar() {
  const { data, setData, post, processing, errors } = useForm({ email: '', password: '' })

  function submit(event: FormEvent) {
    event.preventDefault()
    post('/entrar')
  }

  return (
    <GuestShell compactArt>
      <Head title="Entrar" />

      <div className="relative mt-auto px-7 pt-56 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        <h1 className="text-[28px] leading-snug font-bold tracking-tight">Entrar</h1>
        <p className="mt-2 text-[15px] font-medium text-ink/80">Que bom ver vocês de novo.</p>

        <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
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
            autoComplete="current-password"
            value={data.password}
            onChange={(value) => setData('password', value)}
            error={errors.password}
          />

          <button
            type="submit"
            disabled={processing}
            className="mt-2 h-14 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {processing ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Ainda não tem conta?{' '}
          <Link href="/cadastro" className="font-semibold text-accent hover:underline">
            Criar conta
          </Link>
        </p>
      </div>
    </GuestShell>
  )
}
