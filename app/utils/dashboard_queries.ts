import Entry from '#models/entry'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import { buildEvolution, type EvolutionMonth } from '#services/evolution'
import { overallProgress, type Progress } from '#services/room_progress'
import { pendingHighPriorityItems, type PendingHighItem } from '#services/room_highlights'
import type Account from '#models/account'
import { closedMonthsByAccount } from '#utils/account_queries'
import { thisMonth } from '#utils/goal_queries'

/** Histórico do total guardado das contas ativas (D22, D25) do casal, até o mês atual. */
export async function evolutionOf(
  accounts: readonly Account[],
  month: string = thisMonth()
): Promise<EvolutionMonth[]> {
  if (accounts.length === 0) return []
  const ids = accounts.map((account) => account.id)
  const [closed, entries] = await Promise.all([
    closedMonthsByAccount(ids),
    Entry.query()
      .whereIn('account_id', ids)
      .select('account_id', 'type', 'amount_cents', 'occurred_on'),
  ])

  return buildEvolution({
    accounts: accounts.map((account) => ({
      id: account.id,
      openingBalanceCents: account.openingBalanceCents,
      trackingSince: account.trackingSince,
      closedMonths: closed.get(account.id) ?? [],
    })),
    entries: entries.map((entry) => ({
      accountId: entry.accountId,
      type: entry.type,
      amountCents: entry.amountCents,
      occurredOn: entry.occurredOn.toISODate()!,
    })),
    currentMonth: month,
  })
}

export interface RoomsSummary {
  /** `false` quando o casal ainda não criou cômodos. */
  hasRooms: boolean
  progress: Progress
  pendingHigh: PendingHighItem[]
}

/** Progresso geral dos cômodos e até 3 itens de prioridade alta pendentes (módulo 7). */
export async function roomsSummary(coupleId: number): Promise<RoomsSummary> {
  const rooms = await Room.query().where('couple_id', coupleId).orderBy('position').orderBy('id')
  const items =
    rooms.length === 0
      ? []
      : await RoomItem.query()
          .whereIn(
            'room_id',
            rooms.map((room) => room.id)
          )
          .select('id', 'room_id', 'name', 'priority', 'purchased_at')
          .orderBy('id')

  const view = items.map((item) => ({
    id: item.id,
    roomId: item.roomId,
    name: item.name,
    priority: item.priority,
    purchased: item.purchasedAt !== null,
  }))

  return {
    hasRooms: rooms.length > 0,
    progress: overallProgress(
      rooms.map((room) => ({ items: view.filter((item) => item.roomId === room.id) }))
    ),
    pendingHigh: pendingHighPriorityItems(
      rooms.map((room) => ({ id: room.id, name: room.name, position: room.position })),
      view
    ),
  }
}
