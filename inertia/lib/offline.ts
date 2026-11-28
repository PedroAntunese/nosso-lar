import { usePage } from '@inertiajs/react'
import { useSyncExternalStore } from 'react'

/** Prefixo dos caches de páginas do service worker (`public/sw.js`). */
const PAGE_CACHE_PREFIX = 'nl-pages-'

/**
 * Registra o service worker. Só em produção: no `vite dev` os módulos vêm do servidor de
 * desenvolvimento e um cache atrapalharia.
 *
 * Depois que ele assume a página, baixa em segundo plano o código de todas as telas (`pages`)
 * e refaz os pedidos dos arquivos já carregados; assim o service worker guarda tudo e qualquer
 * tela visitada abre sem rede.
 */
export function registerServiceWorker(pages: Record<string, () => Promise<unknown>>) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const start = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        const warm = () => {
          for (const entry of performance.getEntriesByType('resource')) {
            if (new URL(entry.name).pathname.startsWith('/assets/')) {
              fetch(entry.name).catch(() => {})
            }
          }
          Object.values(pages).forEach((load) => void load().catch(() => {}))
        }
        if ('requestIdleCallback' in window) window.requestIdleCallback(warm)
        else setTimeout(warm, 2000)
      })
      .catch((error) => console.warn('Service worker não registrado:', error))
  }
  // O módulo pode rodar depois do evento load (carga por navegação do Inertia ou cache).
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start)
}

/**
 * Apaga as páginas guardadas para consulta offline (dados do casal). Chamado ao sair; o
 * service worker também apaga quando vê o POST /sair passar.
 */
export async function clearOfflinePages() {
  if (!('caches' in window)) return
  const names = await caches.keys()
  await Promise.all(
    names.filter((n) => n.startsWith(PAGE_CACHE_PREFIX)).map((n) => caches.delete(n))
  )
}

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/** O aparelho está sem rede (o servidor fora do ar aparece em `useOfflineSnapshot`). */
export function useDeviceOffline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false
  )
}

/**
 * Quando a página atual veio do cache do service worker: data e hora em que o dado foi baixado
 * (ISO). `null` se veio do servidor.
 */
export function useOfflineSnapshot(): string | null {
  const props = usePage().props as { offlineSnapshot?: string }
  return props.offlineSnapshot ?? null
}

/** Lançar, fechar e editar exigem internet (D27). */
export function useOffline(): boolean {
  const device = useDeviceOffline()
  const snapshot = useOfflineSnapshot()
  return device || snapshot !== null
}
