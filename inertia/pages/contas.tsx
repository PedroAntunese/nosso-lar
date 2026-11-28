import { Head } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Plus } from 'lucide-react'
import type AppPagesController from '#controllers/app_pages_controller'
import { AccountCard } from '~/components/account_card'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { formatBRL } from '~/lib/format'

type Props = InferPageProps<AppPagesController, 'accounts'>

export default function Contas({ totalCents, accounts }: Props) {
  return (
    <AppShell>
      <Head title="Contas" />
      <ScreenHeader title="Contas" />

      <p className="text-sm text-muted">
        {accounts.length} contas ·{' '}
        <span className="font-semibold text-ink tabular-nums">{formatBRL(totalCents)}</span>
      </p>

      <ul className="mt-4 flex flex-col gap-3">
        {accounts.map((account) => (
          <li key={account.id}>
            <AccountCard account={account} />
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="mt-3 flex h-16 w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-line text-sm font-medium text-muted hover:border-accent/60 hover:text-ink"
      >
        <Plus className="size-4" aria-hidden />
        Adicionar conta
      </button>
    </AppShell>
  )
}
