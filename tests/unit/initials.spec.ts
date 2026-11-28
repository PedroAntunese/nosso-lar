import { test } from '@japa/runner'
import { initialsOf } from '#utils/initials'

test.group('initialsOf', () => {
  test('primeira letra do primeiro e do último nome', ({ assert }) => {
    assert.equal(initialsOf('Pedro Antunes'), 'PA')
    assert.equal(initialsOf('Maria da Silva Souza'), 'MS')
  })

  test('um nome só dá uma letra', ({ assert }) => {
    assert.equal(initialsOf('Pedro'), 'P')
  })

  test('ignora espaços sobrando e põe em maiúsculas', ({ assert }) => {
    assert.equal(initialsOf('  ana   lima  '), 'AL')
  })

  test('respeita letras acentuadas', ({ assert }) => {
    assert.equal(initialsOf('Érica Álvares'), 'ÉÁ')
  })

  test('sem nome usa a primeira letra do e-mail', ({ assert }) => {
    assert.equal(initialsOf(null, 'demo@nossolar.app'), 'D')
    assert.equal(initialsOf('   ', 'par@nossolar.app'), 'P')
  })

  test('sem nome nem e-mail devolve vazio', ({ assert }) => {
    assert.equal(initialsOf(undefined), '')
  })
})
