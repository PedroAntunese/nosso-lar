import { DateTime } from 'luxon'
import ExcelJS from 'exceljs'
import type { HttpContext } from '@adonisjs/core/http'
import Account from '#models/account'
import Entry from '#models/entry'
import Goal from '#models/goal'
import MonthlyClosure from '#models/monthly_closure'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import RoomItemQuote from '#models/room_item_quote'
import User from '#models/user'
import {
  buildExportSheets,
  exportFileName,
  type ExportData,
  type ExportSheet,
} from '#services/export_rows'
import { balancesByAccount } from '#utils/account_queries'
import { currentCoupleId } from '#utils/couple'

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Nome de quem fez algo, ou "—" se a pessoa não estiver no casal. */
function nameOf(users: ReadonlyMap<number, User>, id: number | null): string {
  const user = id === null ? undefined : users.get(id)
  return user ? (user.fullName ?? user.email) : '—'
}

/**
 * Exportação para planilha (módulo 8, D20). Só carrega os dados do casal do
 * usuário logado; as linhas saem de `buildExportSheets` e aqui só se escreve
 * o arquivo.
 */
export default class ExportsController {
  async download({ auth, response }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const data = await loadExportData(coupleId)

    const buffer = await writeWorkbook(buildExportSheets(data))
    const fileName = exportFileName(DateTime.now().toISODate()!)

    response.header('Content-Type', XLSX_MIME)
    response.header('Content-Disposition', `attachment; filename="${fileName}"`)
    response.header('Cache-Control', 'no-store')
    return response.send(buffer)
  }
}

/** Todos os dados do casal, na ordem em que aparecem na planilha. */
async function loadExportData(coupleId: number): Promise<ExportData> {
  const [accounts, users, goal, rooms] = await Promise.all([
    // Ativas e arquivadas: a exportação é um backup, o histórico fica.
    Account.query().where('couple_id', coupleId).orderBy('id'),
    User.query().where('couple_id', coupleId),
    Goal.query().where('couple_id', coupleId).first(),
    Room.query().where('couple_id', coupleId).orderBy('position').orderBy('id'),
  ])

  const accountIds = accounts.map((account) => account.id)
  const roomIds = rooms.map((room) => room.id)
  const accountById = new Map<number, Account>(accounts.map((a) => [a.id, a]))
  const userById = new Map(users.map((user) => [user.id, user]))
  const roomById = new Map(rooms.map((room) => [room.id, room]))

  const [balances, entries, closures, items] = await Promise.all([
    balancesByAccount(accounts),
    Entry.query().whereIn('account_id', accountIds).orderBy('occurred_on').orderBy('id'),
    // Só fechamentos em vigor: mês reaberto não está fechado (P12) e seus totais
    // ficam desatualizados até fechar de novo.
    MonthlyClosure.query()
      .whereIn('account_id', accountIds)
      .whereNull('reopened_at')
      .orderBy('account_id')
      .orderBy('month'),
    RoomItem.query().whereIn('room_id', roomIds).orderBy('id'),
  ])
  const quotes = await RoomItemQuote.query()
    .whereIn(
      'room_item_id',
      items.map((item) => item.id)
    )
    .orderBy('id')

  // Ordem da planilha: cômodo (pela posição na lista), depois item.
  const roomOrder = new Map(rooms.map((room, index) => [room.id, index]))
  items.sort((a, b) => roomOrder.get(a.roomId)! - roomOrder.get(b.roomId)! || a.id - b.id)
  const itemById = new Map(items.map((item) => [item.id, item]))
  const itemOrder = new Map(items.map((item, index) => [item.id, index]))
  quotes.sort((a, b) => itemOrder.get(a.roomItemId)! - itemOrder.get(b.roomItemId)! || a.id - b.id)

  return {
    accounts: accounts.map((account) => ({
      name: account.name,
      institution: account.institution,
      balanceCents: balances.get(account.id)!,
      archived: account.archivedAt !== null,
    })),
    entries: entries.map((entry) => ({
      occurredOn: entry.occurredOn.toISODate()!,
      accountName: accountById.get(entry.accountId)!.name,
      type: entry.type,
      amountCents: entry.amountCents,
      note: entry.note,
      authorName: nameOf(userById, entry.createdBy),
    })),
    closures: closures.map((closure) => ({
      accountName: accountById.get(closure.accountId)!.name,
      month: closure.month,
      openingBalanceCents: closure.openingBalanceCents,
      depositsCents: closure.depositsCents,
      yieldsCents: closure.yieldsCents,
      withdrawalsCents: closure.withdrawalsCents,
      expectedBalanceCents: closure.expectedBalanceCents,
      reportedBalanceCents: closure.reportedBalanceCents,
      differenceCents: closure.differenceCents,
      closedByName: nameOf(userById, closure.closedBy),
      closedAt: closure.closedAt.toFormat("yyyy-MM-dd'T'HH:mm:ss"),
    })),
    goal: goal
      ? {
          targetCents: goal.targetCents,
          mode: goal.mode,
          targetMonth: goal.targetMonth,
          monthlyAmountCents: goal.monthlyAmountCents,
        }
      : null,
    items: items.map((item) => ({
      roomName: roomById.get(item.roomId)!.name,
      name: item.name,
      kind: item.kind,
      priority: item.priority,
      purchased: item.purchasedAt !== null,
      amountCents: item.amountCents,
      url: item.productUrl,
    })),
    quotes: quotes.map((quote) => {
      const item = itemById.get(quote.roomItemId)!
      return {
        roomName: roomById.get(item.roomId)!.name,
        itemName: item.name,
        supplier: quote.supplier,
        amountCents: quote.amountCents,
        url: quote.url,
      }
    }),
  }
}

/** Escreve as abas num `.xlsx` em memória. */
async function writeWorkbook(sheets: readonly ExportSheet[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Nosso Lar'
  workbook.created = new Date()

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name, {
      views: [{ state: 'frozen', ySplit: 1 }],
    })
    worksheet.columns = sheet.columns.map((column) => ({
      header: column.header,
      width: column.width,
    }))
    worksheet.getRow(1).font = { bold: true }

    for (const cells of sheet.rows) {
      const row = worksheet.addRow(cells.map((cell) => cell.value))
      for (const [index, cell] of cells.entries()) {
        if (cell.format) row.getCell(index + 1).numFmt = cell.format
      }
    }
  }

  return Buffer.from(await workbook.xlsx.writeBuffer())
}
