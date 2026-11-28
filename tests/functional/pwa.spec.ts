import { readFile } from 'node:fs/promises'
import { test } from '@japa/runner'
import { createUser } from '#tests/helpers'

test.group('PWA: manifesto, ícones e service worker', () => {
  test('manifesto com nome, modo standalone, cores e ícones', async ({ client, assert }) => {
    const response = await client.get('/manifest.webmanifest')
    response.assertStatus(200)
    assert.include(response.header('content-type'), 'json')
    const manifest = JSON.parse(response.text())
    assert.equal(manifest.name, 'Nosso Lar')
    assert.equal(manifest.display, 'standalone')
    assert.equal(manifest.theme_color, '#0b0b0f')
    assert.equal(manifest.background_color, '#0b0b0f')
    assert.equal(manifest.lang, 'pt-BR')
    assert.equal(manifest.start_url, '/')

    const sizes = manifest.icons.map(
      (icon: { sizes: string; purpose: string }) => `${icon.sizes}:${icon.purpose}`
    )
    assert.includeMembers(sizes, ['192x192:any', '512x512:any', '512x512:maskable'])
  })

  test('todos os ícones do manifesto existem e são PNG', async ({ client, assert }) => {
    const manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'))
    for (const icon of manifest.icons as { src: string }[]) {
      const response = await client.get(icon.src)
      response.assertStatus(200)
      assert.equal(response.header('content-type'), 'image/png', icon.src)
    }
    const apple = await client.get('/icons/apple-touch-icon.png')
    apple.assertStatus(200)
  })

  test('service worker é servido na raiz, em JavaScript, para controlar o app todo', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/sw.js')
    response.assertStatus(200)
    assert.include(response.header('content-type'), 'javascript')
    assert.include(response.text(), 'X-Inertia')
  })

  test('a página do app aponta para o manifesto e os ícones', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client.get('/').loginAs(user)
    response.assertStatus(200)
    assert.include(response.text(), '<link rel="manifest" href="/manifest.webmanifest">')
    assert.include(response.text(), 'rel="apple-touch-icon"')
  })

  test('o service worker não guarda a exportação nem as páginas de visitante', async ({
    assert,
  }) => {
    const source = await readFile('public/sw.js', 'utf8')
    for (const path of ['/exportar', '/sair', '/entrar', '/convite']) {
      assert.include(source, `'${path}'`)
    }
  })
})
