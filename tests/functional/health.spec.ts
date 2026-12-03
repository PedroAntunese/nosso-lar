import { test } from '@japa/runner'

test.group('Saúde', () => {
  test('/saude responde 200 sem login', async ({ client, assert }) => {
    const response = await client.get('/saude').redirects(0)
    response.assertStatus(200)
    assert.deepEqual(response.body(), { status: 'ok' })
  })
})
