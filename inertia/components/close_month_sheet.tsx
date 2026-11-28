import { Link } from '@inertiajs/react'
import { CircleCheck, CircleDashed, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AccountCardData, PendingClosureData } from '../../app/utils/view_types'
import { accountGradientStyle } from '~/components/account_card'
import { monthLabel } from '~/lib/format'

/**
 * Folha do botão "Fechar mês": todas as contas ativas com a situação de cada uma. Conta com
 * mês aberto tem o botão "Fechar mês"; com duas ou mais abertas, dá para marcar várias e
 * fechar juntas (`/fechar-mes`). Monte só enquanto estiver aberta.
 */
export function CloseMonthSheet({
  accounts,
  pending,
  onClose,
}: {
  accounts: AccountCardData[]
  pending: PendingClosureData[]
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  const [selected, setSelected] = useState(() => new Set(pending.map((item) => item.accountId)))
  const pendingOf = new Map(pending.map((item) => [item.accountId, item]))
  // Abertas primeiro; dentro de cada grupo, a ordem das contas.
  const rows = [...accounts].sort(
    (a, b) => Number(pendingOf.has(b.id)) - Number(pendingOf.has(a.id))
  )
  const chosen = pending.filter((item) => selected.has(item.accountId))
  const multiple = pending.length > 1

  function toggle(accountId: number) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(accountId)) next.delete(accountId)
      else next.add(accountId)
      return next
    })
  }

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>('a, button, input')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus?.()
    }
  }, [])

  let intro: string
  if (accounts.length === 0) intro = 'Crie uma conta para começar a fechar os meses.'
  else if (pending.length === 0) intro = 'Tudo em dia: nenhuma conta tem mês esperando fechamento.'
  else if (pending.length === 1) intro = '1 conta tem um mês terminado para conferir com o banco.'
  else
    intro = `${pending.length} contas têm um mês terminado para conferir com o banco. Marque as que quiser fechar juntas.`

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        aria-label="Fechar"
        tabIndex={-1}
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 cursor-default bg-black/60"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-month-title"
        className="sheet-panel relative max-h-dvh w-full max-w-[430px] overflow-y-auto rounded-t-[28px] border-t border-line bg-surface px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <header className="mb-1 flex items-center justify-between">
          <h2 id="close-month-title" className="text-[17px] font-semibold">
            Fechar mês
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        <p className="mb-4 text-sm text-muted">{intro}</p>

        <ul className="flex flex-col gap-2">
          {rows.map((account) => {
            const open = pendingOf.get(account.id)
            return (
              <li
                key={account.id}
                className="flex min-h-16 items-center gap-3 rounded-2xl bg-canvas px-3 py-2.5"
              >
                {multiple &&
                  (open ? (
                    <input
                      type="checkbox"
                      checked={selected.has(account.id)}
                      onChange={() => toggle(account.id)}
                      aria-label={`Incluir ${account.name} no fechamento em conjunto`}
                      className="size-5 shrink-0 cursor-pointer accent-accent"
                    />
                  ) : (
                    <span aria-hidden className="size-5 shrink-0" />
                  ))}
                <span
                  aria-hidden
                  className="size-9 shrink-0 rounded-full"
                  style={accountGradientStyle(account.color)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{account.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted">
                    {open ? (
                      <>
                        <CircleDashed className="size-3.5 shrink-0" aria-hidden />
                        {monthLabel(open.month)} em aberto
                      </>
                    ) : account.lastClosedMonth ? (
                      <>
                        <CircleCheck className="size-3.5 shrink-0 text-positive" aria-hidden />
                        Fechado até {monthLabel(account.lastClosedMonth)}
                      </>
                    ) : (
                      'Nenhum mês terminou ainda'
                    )}
                  </span>
                </span>
                {open ? (
                  <Link
                    href={`/contas/${account.id}/fechar/${open.month}`}
                    data-needs-online
                    aria-label={`Fechar ${monthLabel(open.month)} de ${account.name}`}
                    className="flex h-9 shrink-0 items-center rounded-full bg-brand px-4 text-xs font-semibold"
                  >
                    Fechar mês
                  </Link>
                ) : (
                  <span className="shrink-0 rounded-full bg-positive/15 px-2.5 py-1 text-[11px] font-semibold text-positive">
                    Em dia
                  </span>
                )}
              </li>
            )
          })}
        </ul>

        {multiple &&
          (chosen.length === 0 ? (
            <p className="mt-4 flex h-14 items-center justify-center rounded-full border border-line text-sm text-muted">
              Marque as contas para fechar juntas
            </p>
          ) : (
            <Link
              href={`/fechar-mes?contas=${chosen.map((item) => item.accountId).join(',')}`}
              data-needs-online
              className="mt-4 flex h-14 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff]"
            >
              {chosen.length === 1 ? 'Fechar 1 conta' : `Fechar ${chosen.length} contas juntas`}
            </Link>
          ))}
      </div>
    </div>
  )
}
