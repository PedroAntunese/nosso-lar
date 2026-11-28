import { Head } from '@inertiajs/react'
import { Sofa } from 'lucide-react'
import { AppShell, ScreenHeader } from '~/components/app_shell'

export default function Comodos() {
  return (
    <AppShell>
      <Head title="Cômodos" />
      <ScreenHeader title="Cômodos" />

      <div className="mt-10 flex flex-col items-center rounded-3xl border border-line bg-surface px-6 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-brand">
          <Sofa className="size-7" aria-hidden />
        </span>
        <h2 className="mt-5 text-lg font-semibold">Cômodos chegam em breve</h2>
        <p className="mt-2 max-w-64 text-sm text-muted">
          Aqui vocês vão planejar cada cômodo: itens, fotos, orçamentos e o que já foi comprado.
        </p>
      </div>
    </AppShell>
  )
}
