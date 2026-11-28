/**
 * Cômodos no painel: os próximos itens de prioridade alta ainda não comprados.
 * Função pura; o controller carrega cômodos e itens.
 */

export interface HighlightRoom {
  id: number
  name: string
  /** Ordem do cômodo na lista (menor primeiro). */
  position: number
}

export interface HighlightItem {
  id: number
  roomId: number
  name: string
  priority: 'high' | 'medium' | 'low'
  purchased: boolean
}

export interface PendingHighItem {
  id: number
  name: string
  roomId: number
  roomName: string
}

/**
 * Até `limit` itens de prioridade alta e não comprados, na ordem dos cômodos e, dentro
 * do cômodo, na ordem de criação (id).
 */
export function pendingHighPriorityItems(
  rooms: readonly HighlightRoom[],
  items: readonly HighlightItem[],
  limit = 3
): PendingHighItem[] {
  const order = new Map(
    [...rooms].sort((a, b) => a.position - b.position || a.id - b.id).map((r, i) => [r.id, i])
  )
  const names = new Map(rooms.map((room) => [room.id, room.name]))

  return items
    .filter((item) => item.priority === 'high' && !item.purchased && order.has(item.roomId))
    .sort((a, b) => order.get(a.roomId)! - order.get(b.roomId)! || a.id - b.id)
    .slice(0, Math.max(limit, 0))
    .map((item) => ({
      id: item.id,
      name: item.name,
      roomId: item.roomId,
      roomName: names.get(item.roomId)!,
    }))
}
