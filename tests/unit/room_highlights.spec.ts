import { test } from '@japa/runner'
import {
  pendingHighPriorityItems,
  type HighlightItem,
  type HighlightRoom,
} from '#services/room_highlights'

const rooms: HighlightRoom[] = [
  { id: 1, name: 'Sala', position: 1 },
  { id: 2, name: 'Cozinha', position: 0 },
]

function item(id: number, roomId: number, overrides: Partial<HighlightItem> = {}): HighlightItem {
  return { id, roomId, name: `Item ${id}`, priority: 'high', purchased: false, ...overrides }
}

test.group('room_highlights: itens de prioridade alta pendentes', () => {
  test('só prioridade alta e não comprado', ({ assert }) => {
    const result = pendingHighPriorityItems(rooms, [
      item(1, 1),
      item(2, 1, { priority: 'medium' }),
      item(3, 1, { priority: 'low' }),
      item(4, 1, { purchased: true }),
    ])
    assert.deepEqual(
      result.map((r) => r.id),
      [1]
    )
  })

  test('segue a ordem dos cômodos e, dentro dele, a de criação', ({ assert }) => {
    const result = pendingHighPriorityItems(rooms, [item(5, 1), item(3, 2), item(4, 2)])
    assert.deepEqual(
      result.map((r) => [r.id, r.roomName]),
      [
        [3, 'Cozinha'],
        [4, 'Cozinha'],
        [5, 'Sala'],
      ]
    )
  })

  test('limita a 3 por padrão e aceita outro limite', ({ assert }) => {
    const items = [item(1, 1), item(2, 1), item(3, 1), item(4, 1)]
    assert.lengthOf(pendingHighPriorityItems(rooms, items), 3)
    assert.lengthOf(pendingHighPriorityItems(rooms, items, 1), 1)
    assert.lengthOf(pendingHighPriorityItems(rooms, items, 0), 0)
  })

  test('ignora item de cômodo desconhecido e lista vazia dá vazio', ({ assert }) => {
    assert.deepEqual(pendingHighPriorityItems(rooms, [item(1, 99)]), [])
    assert.deepEqual(pendingHighPriorityItems([], []), [])
  })
})
