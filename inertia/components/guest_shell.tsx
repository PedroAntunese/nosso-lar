import type { ReactNode } from 'react'
import { RingArt } from '~/components/ring_art'

/** Coluna das telas de visitante (boas-vindas, entrar, cadastro): sem barra de navegação. */
export function GuestShell({
  children,
  compactArt = false,
}: {
  children: ReactNode
  /** Arte menor no topo, para dar espaço ao formulário. */
  compactArt?: boolean
}) {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-canvas md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-[40px] md:border md:border-line">
      <RingArt className={compactArt ? '-top-28 opacity-80' : ''} />
      {children}
    </div>
  )
}
