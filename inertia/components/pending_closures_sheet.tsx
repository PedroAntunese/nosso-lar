import { Link } from '@inertiajs/react'
import { CircleCheck, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PendingClosureData } from '../../app/utils/view_types'
import { ACCOUNT_GRADIENTS } from '~/components/account_card'
import { monthLabel } from '~/lib/format'

/**
 * Folha do botão "Fechar mês": uma linha por conta com mês pendente, cada uma
 * levando à tela de fechamento. Sem pendências, informa "Tudo fechado".
 * Monte só enquanto estiver aberta.
 */
export function PendingClosuresSheet({
  pending,
  onClose,
}: {
  pending: PendingClosureData[]
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus?.()
    }
  }, [])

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
        aria-labelledby="pending-sheet-title"
        className="sheet-panel relative max-h-dvh w-full max-w-[430px] overflow-y-auto rounded-t-[28px] border-t border-line bg-surface px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <header className="mb-4 flex items-center justify-between">
          <h2 id="pending-sheet-title" className="text-[17px] font-semibold">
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

        {pending.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <CircleCheck className="size-9 text-positive" aria-hidden />
            <p className="text-[15px] font-semibold">Tudo fechado</p>
            <p className="text-sm text-muted">Nenhuma conta tem mês esperando fechamento.</p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">
              Estas contas têm um mês terminado para conferir com o banco.
            </p>
            <ul className="flex flex-col gap-2">
              {pending.map((item) => (
                <li key={item.accountId}>
                  <Link
                    href={`/contas/${item.accountId}/fechar/${item.month}`}
                    data-needs-online
                    className="flex min-h-14 items-center gap-3 rounded-2xl bg-canvas p-3 hover:ring-1 hover:ring-accent/60"
                  >
                    <span
                      aria-hidden
                      className={`size-9 shrink-0 rounded-full ${ACCOUNT_GRADIENTS[item.color]}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {item.accountName}
                      </span>
                      <span className="block text-xs text-muted">
                        Fechar {monthLabel(item.month)}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
