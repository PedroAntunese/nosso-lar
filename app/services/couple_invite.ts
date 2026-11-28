import { createHash, randomBytes } from 'node:crypto'
import type { DateTime } from 'luxon'

/** Tempo de vida de um convite (D08). */
export const INVITE_TTL_SECONDS = 120

/** Pessoas por casal (D07). */
export const COUPLE_MAX_MEMBERS = 2

/** Por que um convite não pode ser usado. */
export type InviteRefusal = 'unknown' | 'used' | 'expired' | 'couple_full'

export type InviteCheck = { ok: true } | { ok: false; reason: InviteRefusal }

/** O que a regra precisa saber do convite (um recorte do modelo). */
export interface InviteState {
  expiresAt: DateTime
  usedAt: DateTime | null
}

/**
 * Token aleatório de 256 bits, em base64url. Só vai para o QR: o banco guarda
 * `hashToken(token)`.
 */
export function generateToken(): string {
  return randomBytes(32).toString('base64url')
}

/** SHA-256 do token em hexadecimal: o que o banco guarda. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * Regra de validade do convite (função pura).
 *
 * Ordem das recusas: token desconhecido, já usado, expirado, casal completo.
 * Expira em `expiresAt`: nesse instante exato já não vale.
 *
 * @param invite o convite achado pelo hash do token, ou `null` se não existe
 * @param membersCount quantas pessoas o casal já tem
 */
export function checkInvite(
  invite: InviteState | null,
  membersCount: number,
  now: DateTime
): InviteCheck {
  if (!invite) return { ok: false, reason: 'unknown' }
  if (invite.usedAt) return { ok: false, reason: 'used' }
  if (now >= invite.expiresAt) return { ok: false, reason: 'expired' }
  if (membersCount >= COUPLE_MAX_MEMBERS) return { ok: false, reason: 'couple_full' }
  return { ok: true }
}

/** Mensagem para a pessoa, em português, para cada recusa. */
export function refusalMessage(reason: InviteRefusal): string {
  switch (reason) {
    case 'unknown':
      return 'Este convite não existe. Peça um novo QR Code ao seu par.'
    case 'used':
      return 'Este convite já foi usado. Peça um novo QR Code ao seu par.'
    case 'expired':
      return 'Este convite expirou. Convites valem por 2 minutos; peça um novo QR Code ao seu par.'
    case 'couple_full':
      return 'Este casal já tem duas pessoas, então não aceita mais ninguém.'
  }
}

/** Segundos que faltam para expirar, sem passar de zero. */
export function secondsLeft(expiresAt: DateTime, now: DateTime): number {
  return Math.max(0, Math.ceil(expiresAt.diff(now, 'seconds').seconds))
}
