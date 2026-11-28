import { Link, usePage } from '@inertiajs/react'
import type { SharedProps } from '@adonisjs/inertia/types'
import { Heart, LogOut, QrCode } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { clearOfflinePages } from '~/lib/offline'

/**
 * Avatares do casal no topo do painel. O primeiro é você (iniciais reais) e
 * abre um menu com nome, e-mail e "Sair"; o segundo é o par, ainda sem foto.
 */
export function AccountMenu() {
  const { user, couple } = usePage<SharedProps>().props
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') setOpen(false)
      } else if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) return null

  const together = (couple?.membersCount ?? 1) > 1

  return (
    <div ref={rootRef} className="relative flex pt-1">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Conta de ${user.fullName ?? user.email}`}
        className="relative z-10 flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-brand text-sm font-bold"
      >
        {user.initials}
      </button>
      <span
        className="-ml-3 flex size-11 items-center justify-center rounded-full border-2 border-canvas bg-surface-2 text-accent-soft"
        title={together ? 'Vocês dois estão no casal' : 'Seu par ainda não entrou'}
      >
        <Heart className="size-4" fill={together ? 'currentColor' : 'none'} aria-hidden />
        <span className="sr-only">
          {together ? 'Vocês dois estão no casal' : 'Seu par ainda não entrou'}
        </span>
      </span>

      {open && (
        <div
          role="menu"
          className="absolute top-14 right-0 z-30 w-64 rounded-2xl border border-line bg-surface p-2 shadow-xl"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.fullName ?? user.email}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          {!together && (
            <Link
              href="/convite"
              role="menuitem"
              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface-2"
            >
              <QrCode className="size-4" aria-hidden />
              Convidar parceiro(a)
            </Link>
          )}
          <Link
            href="/sair"
            method="post"
            as="button"
            data-needs-online
            onClick={() => void clearOfflinePages()}
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface-2"
          >
            <LogOut className="size-4" aria-hidden />
            Sair
          </Link>
        </div>
      )}
    </div>
  )
}
