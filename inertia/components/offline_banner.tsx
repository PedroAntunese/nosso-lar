import { router, usePage } from '@inertiajs/react'
import { WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { dateTimeLabel } from '~/lib/format'
import { useDeviceOffline, useOffline, useOfflineSnapshot } from '~/lib/offline'

/** Com o servidor fora do ar, tenta voltar ao dado fresco de tempos em tempos. */
const RETRY_MS = 20000

const NEEDS_ONLINE = '[data-needs-online]'

/**
 * Faixa discreta "Offline · dados de <data e hora>" e o bloqueio de edição offline (D27):
 *  - a faixa aparece quando a página veio do cache ou o aparelho está sem rede;
 *  - qualquer envio (POST, PUT, PATCH, DELETE) do Inertia é cancelado;
 *  - controles marcados com `data-needs-online` ficam desabilitados.
 * Volta sozinho ao dado fresco quando a conexão retorna.
 */
export function OfflineBanner() {
  const offline = useOffline()
  const deviceOffline = useDeviceOffline()
  const snapshot = useOfflineSnapshot()
  const { url, component } = usePage()
  const offlineRef = useRef(offline)
  offlineRef.current = offline

  // Quando uma página aberta sem rede não veio do cache (já estava na tela), a data é a de
  // quando ela foi carregada.
  const [loadedAt, setLoadedAt] = useState(() => new Date().toISOString())
  useEffect(() => {
    if (!offlineRef.current) setLoadedAt(new Date().toISOString())
  }, [url, component])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-offline', offline)
    return () => document.documentElement.removeAttribute('data-offline')
  }, [offline])

  // Cancela qualquer envio ao servidor enquanto estiver offline.
  useEffect(() => {
    return router.on('before', (event) => {
      if (offlineRef.current && event.detail.visit.method !== 'get') return false
    })
  }, [])

  // Cliques (e Enter/espaço) em controles que precisam de internet não fazem nada offline.
  useEffect(() => {
    function block(event: Event) {
      if (!offlineRef.current) return
      if ((event.target as Element | null)?.closest?.(NEEDS_ONLINE)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('click', block, true)
    return () => document.removeEventListener('click', block, true)
  }, [])

  // Sinaliza o bloqueio a leitores de tela: aria-disabled nos controles marcados.
  useEffect(() => {
    function mark() {
      document.querySelectorAll(NEEDS_ONLINE).forEach((el) => {
        if (offline) el.setAttribute('aria-disabled', 'true')
        else el.removeAttribute('aria-disabled')
      })
    }
    mark()
    if (!offline) return
    const observer = new MutationObserver(mark)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [offline])

  // Voltou a conexão (ou o servidor): recarrega a página para sair do dado guardado.
  useEffect(() => {
    if (!offline) return
    const retry = () => {
      if (navigator.onLine) router.reload({ showProgress: false })
    }
    window.addEventListener('online', retry)
    const timer = snapshot ? window.setInterval(retry, RETRY_MS) : undefined
    return () => {
      window.removeEventListener('online', retry)
      window.clearInterval(timer)
    }
  }, [offline, snapshot])

  if (!offline) return null

  const when = snapshot ?? (deviceOffline ? loadedAt : null)

  return (
    <div
      role="status"
      className="mx-5 mt-[max(env(safe-area-inset-top),0.75rem)] flex items-start gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-xs text-muted"
    >
      <WifiOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <p>
        <span className="font-semibold text-ink">
          Offline{when ? ` · dados de ${dateTimeLabel(when)}` : ''}
        </span>
        <br />
        Lançar, fechar e editar precisam de internet.
      </p>
    </div>
  )
}
