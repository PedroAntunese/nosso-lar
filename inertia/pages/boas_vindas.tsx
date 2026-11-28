import { Head, Link } from '@inertiajs/react'
import { ChevronRight } from 'lucide-react'
import { GuestShell } from '~/components/guest_shell'

export default function BoasVindas() {
  return (
    <GuestShell>
      <Head title="Boas-vindas" />

      <div className="relative mt-auto px-7 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        <h1 className="text-[28px] leading-snug font-bold tracking-tight">
          O jeito mais simples de juntar dinheiro em casal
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
            href="/cadastro"
            aria-label="Começar"
            className="flex size-16 items-center justify-center rounded-full bg-brand shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-105"
          >
            <ChevronRight className="size-6" aria-hidden />
          </Link>
        </div>

        <p className="mt-8 text-center text-sm text-muted">
          <Link href="/entrar" className="font-semibold text-accent hover:underline">
            Já tenho conta
          </Link>
        </p>
      </div>
    </GuestShell>
  )
}
