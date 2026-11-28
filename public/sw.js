/*
 * Service worker do Nosso Lar (D01, D27): instalável e com consulta offline.
 *
 *  - Arquivos estáticos (/assets, /icons, manifesto): cache primeiro. Os de /assets têm hash
 *    no nome, então nunca ficam velhos.
 *  - Páginas: rede primeiro, cache se estiver offline. O HTML e o JSON do Inertia
 *    (cabeçalho X-Inertia) ficam em caches separados, porque a mesma URL responde os dois.
 *    Quando a resposta vem do cache, o SW grava nela a data do dado (`offlineSnapshot`), e o app
 *    mostra a faixa "Offline · dados de ...".
 *  - Nunca entra no cache: POST/PUT/PATCH/DELETE, /exportar, telas de visitante e convite,
 *    respostas com erro ou redirecionadas (sessão expirada).
 *  - Ao sair (POST /sair) ou entrar, os caches de páginas são apagados: nenhum dado de um
 *    casal fica para o próximo usuário do aparelho. Fotos (/fotos/:id) só chegam ao cache
 *    se o servidor as entregou ao usuário logado, e saem junto com as páginas.
 *
 * Mudou algo aqui? Suba VERSION para descartar os caches antigos.
 */
const VERSION = 'v1'
const STATIC_CACHE = `nl-static-${VERSION}`
const HTML_CACHE = `nl-pages-html-${VERSION}`
const DATA_CACHE = `nl-pages-data-${VERSION}`
const PAGE_CACHE_PREFIX = 'nl-pages-'
const NETWORK_TIMEOUT_MS = 10000

/** Rotas que nunca vão para o cache de páginas. */
const NEVER_CACHE_PREFIXES = [
  '/exportar',
  '/sair',
  '/entrar',
  '/cadastro',
  '/boas-vindas',
  '/convite',
  '/sw.js',
]
/** Rotas que, ao receber um POST, esvaziam o cache de páginas (troca de sessão). */
const SESSION_CHANGE_PATHS = ['/sair', '/entrar', '/cadastro']

function startsWithPath(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest'
  )
}

function isPageCacheable(url) {
  return !NEVER_CACHE_PREFIXES.some((prefix) => startsWithPath(url.pathname, prefix))
}

function isInertiaRequest(request) {
  return request.headers.has('X-Inertia')
}

/** Recarga parcial do Inertia devolve só parte das props: não serve como página. */
function isPartialInertiaRequest(request) {
  return (
    request.headers.has('X-Inertia-Partial-Data') ||
    request.headers.has('X-Inertia-Partial-Component')
  )
}

/** A resposta do servidor é uma página válida para guardar? */
function isStorable(response) {
  return response.status === 200 && response.type === 'basic' && !response.redirected
}

function isServerDown(response) {
  return response.status === 502 || response.status === 503 || response.status === 504
}

function pageKey(url) {
  return new Request(url.origin + url.pathname + url.search, { method: 'GET' })
}

async function clearPageCaches() {
  const names = await caches.keys()
  await Promise.all(
    names.filter((n) => n.startsWith(PAGE_CACHE_PREFIX)).map((n) => caches.delete(n))
  )
}

/* ----------------------------- ciclo de vida ----------------------------- */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [STATIC_CACHE, HTML_CACHE, DATA_CACHE]
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith('nl-') && !keep.includes(n)).map((n) => caches.delete(n))
      )
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'clear-page-caches') {
    event.waitUntil(clearPageCaches())
  }
})

/* --------------------------------- fetch --------------------------------- */

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.method !== 'GET') {
    if (request.method === 'POST' && SESSION_CHANGE_PATHS.includes(url.pathname)) {
      event.respondWith(
        fetch(request).then(async (response) => {
          await clearPageCaches()
          return response
        })
      )
    }
    return
  }

  if (isStaticAsset(url)) {
    event.respondWith(staticStrategy(request))
    return
  }

  if (!isPageCacheable(url) || isPartialInertiaRequest(request)) return

  if (isInertiaRequest(request)) {
    event.respondWith(pageStrategy(request, url, DATA_CACHE, 'data'))
  } else if (request.mode === 'navigate') {
    event.respondWith(pageStrategy(request, url, HTML_CACHE, 'html'))
  } else if (url.pathname.startsWith('/fotos/')) {
    event.respondWith(pageStrategy(request, url, HTML_CACHE, 'photo'))
  }
})

async function staticStrategy(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  if (cached) {
    // O manifesto não tem hash: confere em segundo plano. Os demais nunca mudam.
    if (new URL(request.url).pathname === '/manifest.webmanifest') {
      fetch(request)
        .then((fresh) => fresh.ok && cache.put(request, fresh))
        .catch(() => {})
    }
    return cached
  }
  const response = await fetch(request)
  if (response.ok && response.type === 'basic') cache.put(request, response.clone())
  return response
}

async function pageStrategy(request, url, cacheName, kind) {
  const cache = await caches.open(cacheName)
  const key = pageKey(url)
  const cached = await cache.match(key, { ignoreVary: true })

  try {
    const response = await fetchWithTimeout(request, cached ? NETWORK_TIMEOUT_MS : 0)
    if (isServerDown(response) && cached) return fromCache(cached, kind)
    if (isStorable(response) && looksLikeExpectedBody(response, kind)) {
      const copy = await withSnapshotDate(response.clone())
      await cache.put(key, copy)
    }
    return response
  } catch {
    if (cached) return fromCache(cached, kind)
    return missResponse(request, url, kind)
  }
}

/** Evita guardar, por exemplo, JSON de erro no lugar da página. */
function looksLikeExpectedBody(response, kind) {
  const type = response.headers.get('Content-Type') || ''
  if (kind === 'html') return type.includes('text/html')
  if (kind === 'data') return response.headers.has('X-Inertia') && type.includes('json')
  return type.startsWith('image/')
}

function fetchWithTimeout(request, timeoutMs) {
  if (!timeoutMs) return fetch(request)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer))
}

/** Guarda a hora em que o dado foi baixado, junto da resposta. */
async function withSnapshotDate(response) {
  const headers = new Headers(response.headers)
  headers.set('X-Nl-Cached-At', new Date().toISOString())
  return new Response(await response.blob(), {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/** Serve do cache, marcando no corpo que o dado é antigo (a faixa offline lê essa marca). */
async function fromCache(cached, kind) {
  if (kind === 'photo') return cached
  const cachedAt = cached.headers.get('X-Nl-Cached-At') || ''
  const headers = new Headers(cached.headers)
  headers.delete('Content-Length')
  headers.delete('Content-Encoding')
  headers.set('X-Nl-From-Cache', '1')
  const body = markSnapshot(await cached.text(), cachedAt, kind)
  return new Response(body, { status: cached.status, statusText: cached.statusText, headers })
}

/** Põe `offlineSnapshot` nas props da página (JSON do Inertia ou data-page do HTML). */
function markSnapshot(text, cachedAt, kind) {
  if (!cachedAt) return text
  if (kind === 'data') {
    try {
      const page = JSON.parse(text)
      page.props = { ...(page.props || {}), offlineSnapshot: cachedAt }
      return JSON.stringify(page)
    } catch {
      return text
    }
  }
  // No HTML, o JSON da página fica escapado no atributo data-page do #app.
  return text.replace(
    /&quot;props&quot;:\{(?!\})/,
    `&quot;props&quot;:{&quot;offlineSnapshot&quot;:&quot;${cachedAt}&quot;,`
  )
}

/** Sem rede e sem cópia: a tela nunca foi aberta neste aparelho. */
function missResponse(request, url, kind) {
  if (kind === 'data') {
    // 409 + X-Inertia-Location faz o Inertia navegar de verdade, caindo na página abaixo.
    return new Response('', { status: 409, headers: { 'X-Inertia-Location': url.href } })
  }
  if (kind === 'photo') return new Response('', { status: 504 })
  return new Response(OFFLINE_PAGE, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}

const OFFLINE_PAGE = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0b0b0f"><title>Sem conexão · Nosso Lar</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0b0f;color:#f5f5f7;
font:14px/1.5 system-ui,sans-serif;text-align:center;padding:24px}
h1{font-size:17px;margin:0 0 8px}p{color:#8b8b96;margin:0 0 20px}
a,button{display:inline-block;min-height:44px;padding:0 24px;border-radius:999px;border:0;
background:#8b7cff;color:#0b0b0f;font:600 14px system-ui;line-height:44px;text-decoration:none}
</style></head><body><main>
<h1>Sem conexão</h1>
<p>Esta tela ainda não foi aberta neste aparelho,<br>então não há dados guardados dela.</p>
<a href="/">Voltar ao painel</a>
</main></body></html>`

/* Ponto de entrada para os testes (tests/unit/service_worker.spec.ts). */
self.__nossoLarSw = { isStaticAsset, isPageCacheable, isStorable, markSnapshot, isServerDown }
