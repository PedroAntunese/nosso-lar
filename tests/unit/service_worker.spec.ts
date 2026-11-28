import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { test } from '@japa/runner'

/** Regras do `public/sw.js`, carregado num contexto isolado (sem navegador). */
type Sw = {
  isStaticAsset(url: URL): boolean
  isPageCacheable(url: URL): boolean
  isStorable(response: { status: number; type: string; redirected: boolean }): boolean
  isServerDown(response: { status: number }): boolean
  markSnapshot(text: string, cachedAt: string, kind: 'html' | 'data'): string
}

function loadSw(): { sw: Sw; listeners: Record<string, unknown> } {
  const listeners: Record<string, unknown> = {}
  const self = {
    location: { origin: 'http://localhost' },
    addEventListener: (name: string, fn: unknown) => (listeners[name] = fn),
  }
  const context = vm.createContext({ self, URL, Request, Response, Headers })
  vm.runInContext(readFileSync('public/sw.js', 'utf8'), context)
  return { sw: (self as unknown as { __nossoLarSw: Sw }).__nossoLarSw, listeners }
}

const u = (path: string) => new URL(path, 'http://localhost')

test.group('Service worker: o que entra no cache', () => {
  test('arquivos estáticos entram; páginas e dados não', ({ assert }) => {
    const { sw } = loadSw()
    for (const path of ['/assets/app-abc123.js', '/icons/icon-192.png', '/manifest.webmanifest']) {
      assert.isTrue(sw.isStaticAsset(u(path)), path)
    }
    for (const path of ['/', '/contas', '/exportar', '/fotos/1']) {
      assert.isFalse(sw.isStaticAsset(u(path)), path)
    }
  })

  test('páginas do app podem ser guardadas', ({ assert }) => {
    const { sw } = loadSw()
    const paths = ['/', '/contas', '/contas/3', '/evolucao', '/comodos/2', '/itens/9', '/fotos/4']
    for (const path of paths) assert.isTrue(sw.isPageCacheable(u(path)), path)
  })

  test('exportação, sair, entrada de visitante e convite nunca são guardados', ({ assert }) => {
    const { sw } = loadSw()
    const never = [
      '/exportar',
      '/exportar?x=1',
      '/sair',
      '/entrar',
      '/cadastro',
      '/boas-vindas',
      '/convite',
      '/convite/abc123',
      '/sw.js',
    ]
    for (const path of never) assert.isFalse(sw.isPageCacheable(u(path)), path)
    // O prefixo vale por segmento inteiro: "/exportacoes" não é "/exportar".
    assert.isTrue(sw.isPageCacheable(u('/exportacoes')))
  })

  test('só respostas 200, do próprio servidor e sem redirecionamento são guardadas', ({
    assert,
  }) => {
    const { sw } = loadSw()
    const ok = { status: 200, type: 'basic', redirected: false }
    assert.isTrue(sw.isStorable(ok))
    assert.isFalse(sw.isStorable({ ...ok, redirected: true }), 'sessão expirada vira /entrar')
    assert.isFalse(sw.isStorable({ ...ok, status: 302 }))
    assert.isFalse(sw.isStorable({ ...ok, status: 404 }))
    assert.isFalse(sw.isStorable({ ...ok, status: 500 }))
    assert.isFalse(sw.isStorable({ ...ok, type: 'opaque' }))
  })

  test('502, 503 e 504 contam como servidor fora do ar', ({ assert }) => {
    const { sw } = loadSw()
    for (const status of [502, 503, 504]) assert.isTrue(sw.isServerDown({ status }))
    for (const status of [200, 404, 500]) assert.isFalse(sw.isServerDown({ status }))
  })

  test('registra install, activate, message e fetch', ({ assert }) => {
    const { listeners } = loadSw()
    assert.sameMembers(Object.keys(listeners), ['install', 'activate', 'message', 'fetch'])
  })
})

test.group('Service worker: marca de dado antigo', () => {
  const cachedAt = '2026-11-28T17:05:00.000Z'

  test('JSON do Inertia ganha offlineSnapshot nas props', ({ assert }) => {
    const { sw } = loadSw()
    const page = { component: 'painel', props: { user: { id: 1 }, total: 100 }, url: '/' }
    const marked = JSON.parse(sw.markSnapshot(JSON.stringify(page), cachedAt, 'data'))
    assert.equal(marked.props.offlineSnapshot, cachedAt)
    assert.equal(marked.props.total, 100)
    assert.equal(marked.component, 'painel')
  })

  test('HTML ganha offlineSnapshot no data-page, que continua JSON válido', ({ assert }) => {
    const { sw } = loadSw()
    const page = { component: 'painel', props: { user: { id: 1 }, nota: 'a "b" & c' }, url: '/' }
    const escaped = JSON.stringify(page).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    const html = `<body><div id="app" data-page="${escaped}"></div></body>`
    const marked = sw.markSnapshot(html, cachedAt, 'html')
    const attribute = /data-page="([^"]*)"/.exec(marked)![1]
    const decoded = JSON.parse(attribute.replaceAll('&quot;', '"').replaceAll('&amp;', '&'))
    assert.equal(decoded.props.offlineSnapshot, cachedAt)
    assert.equal(decoded.props.nota, 'a "b" & c')
  })

  test('sem data guardada, devolve o texto como veio', ({ assert }) => {
    const { sw } = loadSw()
    assert.equal(sw.markSnapshot('{"props":{"a":1}}', '', 'data'), '{"props":{"a":1}}')
    assert.equal(sw.markSnapshot('texto que não é JSON', cachedAt, 'data'), 'texto que não é JSON')
  })
})
