import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import {
  checkInvite,
  generateToken,
  hashToken,
  INVITE_TTL_SECONDS,
  refusalMessage,
  secondsLeft,
  type InviteRefusal,
} from '#services/couple_invite'

const NOW = DateTime.fromISO('2026-11-28T12:00:00Z', { zone: 'utc' })
const validInvite = () => ({ expiresAt: NOW.plus({ seconds: INVITE_TTL_SECONDS }), usedAt: null })

test.group('checkInvite', () => {
  test('convite novo, casal com 1 pessoa: vale', ({ assert }) => {
    assert.deepEqual(checkInvite(validInvite(), 1, NOW), { ok: true })
  })

  test('vale até o último segundo', ({ assert }) => {
    assert.deepEqual(checkInvite(validInvite(), 1, NOW.plus({ seconds: 119 })), { ok: true })
  })

  test('expira em 2 minutos', ({ assert }) => {
    const invite = validInvite()
    assert.deepEqual(checkInvite(invite, 1, NOW.plus({ seconds: 120 })), {
      ok: false,
      reason: 'expired',
    })
    assert.deepEqual(checkInvite(invite, 1, NOW.plus({ seconds: 121 })), {
      ok: false,
      reason: 'expired',
    })
  })

  test('já usado', ({ assert }) => {
    const invite = { ...validInvite(), usedAt: NOW.plus({ seconds: 10 }) }
    assert.deepEqual(checkInvite(invite, 1, NOW.plus({ seconds: 20 })), {
      ok: false,
      reason: 'used',
    })
  })

  test('casal completo (2 pessoas)', ({ assert }) => {
    assert.deepEqual(checkInvite(validInvite(), 2, NOW), { ok: false, reason: 'couple_full' })
    assert.deepEqual(checkInvite(validInvite(), 3, NOW), { ok: false, reason: 'couple_full' })
  })

  test('token desconhecido', ({ assert }) => {
    assert.deepEqual(checkInvite(null, 1, NOW), { ok: false, reason: 'unknown' })
  })

  test('usado tem prioridade sobre expirado e sobre casal completo', ({ assert }) => {
    const invite = { expiresAt: NOW.minus({ minutes: 5 }), usedAt: NOW.minus({ minutes: 6 }) }
    assert.deepEqual(checkInvite(invite, 2, NOW), { ok: false, reason: 'used' })
  })

  test('expirado tem prioridade sobre casal completo', ({ assert }) => {
    const invite = { expiresAt: NOW.minus({ seconds: 1 }), usedAt: null }
    assert.deepEqual(checkInvite(invite, 2, NOW), { ok: false, reason: 'expired' })
  })
})

test.group('token', () => {
  test('é aleatório e só usa caracteres seguros para URL', ({ assert }) => {
    const a = generateToken()
    const b = generateToken()
    assert.notEqual(a, b)
    assert.match(a, /^[A-Za-z0-9_-]{43}$/)
  })

  test('o hash é SHA-256 em hexadecimal, estável e diferente do token', ({ assert }) => {
    assert.equal(
      hashToken('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    )
    assert.equal(hashToken('abc'), hashToken('abc'))
    assert.notEqual(hashToken('abd'), hashToken('abc'))
  })
})

test.group('mensagens e contagem', () => {
  test('toda recusa tem mensagem em português', ({ assert }) => {
    const reasons: InviteRefusal[] = ['unknown', 'used', 'expired', 'couple_full']
    for (const reason of reasons) {
      assert.isAbove(refusalMessage(reason).length, 10)
    }
    assert.include(refusalMessage('expired'), 'expirou')
    assert.include(refusalMessage('used'), 'já foi usado')
    assert.include(refusalMessage('couple_full'), 'duas pessoas')
    assert.include(refusalMessage('unknown'), 'não existe')
  })

  test('segundos restantes nunca ficam negativos', ({ assert }) => {
    const expiresAt = NOW.plus({ seconds: 120 })
    assert.equal(secondsLeft(expiresAt, NOW), 120)
    assert.equal(secondsLeft(expiresAt, NOW.plus({ milliseconds: 500 })), 120)
    assert.equal(secondsLeft(expiresAt, NOW.plus({ seconds: 119 })), 1)
    assert.equal(secondsLeft(expiresAt, NOW.plus({ seconds: 500 })), 0)
  })
})
