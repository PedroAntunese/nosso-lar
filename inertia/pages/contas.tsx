import { Head, Link } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { ChevronDown, Plus } from 'lucide-react'
import type AccountsController from '#controllers/accounts_controller'
import { AccountCard } from '~/components/account_card'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { formatBRL } from '~/lib/format'

type Props = InferPageProps<AccountsController, 'index'>

export default function Contas({ totalCents, accounts, archivedAccounts }: Props) {
  return (
    <AppShell>
      <Head title="Contas" />
      <ScreenHeader title="Contas" />

      <p className="text-sm text-muted">
        {accounts.length === 1 ? '1 conta' : `${accounts.length} contas`} ·{' '}
        <span className="font-semibold text-ink tabular-nums">{formatBRL(totalCents)}</span>
      </p>

      <ul className="mt-4 flex flex-col gap-3">
        {accounts.map((account) => (
          <li key={account.id}>
            <AccountCard account={account} href={`/contas/${account.id}`} />
          </li>
        ))}
      </ul>

      <Link
        href="/contas/nova"
        data-needs-online
        className="mt-3 flex h-16 w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-line text-sm font-medium text-muted hover:border-accent/60 hover:text-ink"
      >
        <Plus className="size-4" aria-hidden />
        Adicionar conta
      </Link>

      {archivedAccounts.length > 0 && (
        <details className="group mt-8">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[15px] font-semibold marker:hidden">
            <span>
              Arquivadas <span className="font-normal text-muted">({archivedAccounts.length})</span>
            </span>
            <ChevronDown
              className="size-5 text-muted transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <ul className="mt-3 flex flex-col gap-3 opacity-70">
            {archivedAccounts.map((account) => (
              <li key={account.id}>
                <AccountCard account={account} href={`/contas/${account.id}`} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </AppShell>
  )
}
