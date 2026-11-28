import type { EntryType } from '#services/closure_reconciliation'
import { assertCents, sumCents, type Cents } from '#utils/money'
import type { YearMonth } from '#utils/year_month'

/**
 * Linhas da exportação para planilha (D20). Sem banco, sem HTTP e sem
 * `exceljs`: o controller carrega os dados do casal, chama `buildExportSheets`
 * e só escreve o arquivo.
 *
 * Aqui (e só aqui) os centavos viram reais, como número com 2 casas, e as
 * datas viram `Date`, para a planilha somar e ordenar direito.
 */

/** Formatos de célula do Excel. */
export const MONEY_FORMAT = '"R$" #,##0.00'
export const DATE_FORMAT = 'dd/mm/yyyy'
export const DATETIME_FORMAT = 'dd/mm/yyyy hh:mm'
export const MONTH_FORMAT = 'mm/yyyy'

export interface Cell {
  value: string | number | Date | null
  /** Formato numérico da célula (`numFmt`); vazio para texto e inteiros. */
  format?: string
}

export interface ExportColumn {
  header: string
  /** Largura em caracteres. */
  width: number
}

export interface ExportSheet {
  name: string
  columns: ExportColumn[]
  rows: Cell[][]
}

/** Nomes das abas, na ordem do arquivo. */
export const SHEET_NAMES = [
  'Contas',
  'Lançamentos',
  'Fechamentos',
  'Meta',
  'Cômodos',
  'Orçamentos',
] as const

export interface ExportAccount {
  name: string
  institution: string | null
  /** Saldo atual: saldo inicial + aportes + rendimentos − saques. */
  balanceCents: Cents
  archived: boolean
}

export interface ExportEntry {
  /** `YYYY-MM-DD`. */
  occurredOn: string
  accountName: string
  type: EntryType
  amountCents: Cents
  note: string | null
  authorName: string
}

export interface ExportClosure {
  accountName: string
  month: YearMonth
  openingBalanceCents: Cents
  depositsCents: Cents
  yieldsCents: Cents
  withdrawalsCents: Cents
  expectedBalanceCents: Cents
  reportedBalanceCents: Cents
  differenceCents: Cents
  closedByName: string
  /** `YYYY-MM-DDTHH:mm:ss`, no horário local do servidor. */
  closedAt: string
}

export interface ExportGoal {
  targetCents: Cents
  mode: 'by_date' | 'by_monthly_amount'
  targetMonth: YearMonth | null
  monthlyAmountCents: Cents | null
}

export interface ExportItem {
  roomName: string
  name: string
  kind: 'product' | 'service'
  priority: 'high' | 'medium' | 'low'
  purchased: boolean
  amountCents: Cents | null
  url: string | null
}

export interface ExportQuote {
  roomName: string
  itemName: string
  supplier: string
  amountCents: Cents
  url: string | null
}

export interface ExportData {
  accounts: readonly ExportAccount[]
  entries: readonly ExportEntry[]
  closures: readonly ExportClosure[]
  goal: ExportGoal | null
  items: readonly ExportItem[]
  quotes: readonly ExportQuote[]
}

const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  deposit: 'Aporte',
  yield: 'Rendimento',
  withdrawal: 'Saque',
}

const GOAL_MODE_LABELS: Record<ExportGoal['mode'], string> = {
  by_date: 'Por data-alvo',
  by_monthly_amount: 'Por valor mensal',
}

const KIND_LABELS: Record<ExportItem['kind'], string> = {
  product: 'Produto',
  service: 'Serviço',
}

const PRIORITY_LABELS: Record<ExportItem['priority'], string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
}

/**
 * Centavos para reais, como número com 2 casas. Só a exportação faz esta
 * conta: dentro do app o dinheiro nunca sai de centavos inteiros (D06).
 */
export function centsToReais(cents: Cents): number {
  assertCents(cents)
  return Number((cents / 100).toFixed(2))
}

/** Data `YYYY-MM-DD` como data da planilha (meia-noite UTC, sem deslocar de dia). */
export function toSheetDate(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) throw new Error(`data inválida para a planilha: "${isoDate}"`)
  const [, year, month, day] = match
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
}

/** `YYYY-MM-DDTHH:mm:ss` como data e hora da planilha; o horário de parede é mantido. */
export function toSheetDateTime(isoDateTime: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(isoDateTime)
  if (!match) throw new Error(`data e hora inválidas para a planilha: "${isoDateTime}"`)
  const [, year, month, day, hour, minute, second = '0'] = match
  return new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    )
  )
}

const text = (value: string | null): Cell => ({ value })
const money = (cents: Cents | null): Cell => ({
  value: cents === null ? null : centsToReais(cents),
  format: MONEY_FORMAT,
})
const date = (isoDate: string): Cell => ({ value: toSheetDate(isoDate), format: DATE_FORMAT })
const month = (yearMonth: YearMonth): Cell => ({
  value: toSheetDate(`${yearMonth}-01`),
  format: MONTH_FORMAT,
})

function accountsSheet(data: ExportData): ExportSheet {
  return {
    name: 'Contas',
    columns: [
      { header: 'Nome', width: 24 },
      { header: 'Instituição', width: 24 },
      { header: 'Saldo atual', width: 16 },
      { header: 'Arquivada', width: 12 },
    ],
    rows: data.accounts.map((account) => [
      text(account.name),
      text(account.institution),
      money(account.balanceCents),
      text(account.archived ? 'Sim' : 'Não'),
    ]),
  }
}

function entriesSheet(data: ExportData): ExportSheet {
  return {
    name: 'Lançamentos',
    columns: [
      { header: 'Data', width: 12 },
      { header: 'Conta', width: 24 },
      { header: 'Tipo', width: 14 },
      { header: 'Valor', width: 16 },
      { header: 'Observação', width: 36 },
      { header: 'Quem lançou', width: 22 },
    ],
    rows: data.entries.map((entry) => [
      date(entry.occurredOn),
      text(entry.accountName),
      text(ENTRY_TYPE_LABELS[entry.type]),
      money(entry.amountCents),
      text(entry.note),
      text(entry.authorName),
    ]),
  }
}

function closuresSheet(data: ExportData): ExportSheet {
  return {
    name: 'Fechamentos',
    columns: [
      { header: 'Conta', width: 24 },
      { header: 'Mês', width: 10 },
      { header: 'Saldo inicial', width: 16 },
      { header: 'Aportes', width: 16 },
      { header: 'Rendimentos', width: 16 },
      { header: 'Saques', width: 16 },
      { header: 'Esperado', width: 16 },
      { header: 'Informado', width: 16 },
      { header: 'Diferença', width: 14 },
      { header: 'Fechado por', width: 22 },
      { header: 'Fechado em', width: 18 },
    ],
    rows: data.closures.map((closure) => [
      text(closure.accountName),
      month(closure.month),
      money(closure.openingBalanceCents),
      money(closure.depositsCents),
      money(closure.yieldsCents),
      money(closure.withdrawalsCents),
      money(closure.expectedBalanceCents),
      money(closure.reportedBalanceCents),
      money(closure.differenceCents),
      text(closure.closedByName),
      { value: toSheetDateTime(closure.closedAt), format: DATETIME_FORMAT },
    ]),
  }
}

/** Total guardado (D22): soma dos saldos das contas ativas. */
export function investedCents(accounts: readonly ExportAccount[]): Cents {
  return sumCents(accounts.filter((account) => !account.archived).map((a) => a.balanceCents))
}

function goalSheet(data: ExportData): ExportSheet {
  const { goal } = data
  const invested = investedCents(data.accounts)
  return {
    name: 'Meta',
    columns: [
      { header: 'Valor da meta', width: 16 },
      { header: 'Modo', width: 20 },
      { header: 'Data-alvo ou valor mensal', width: 26 },
      { header: 'Já investido', width: 16 },
      { header: 'Falta', width: 16 },
    ],
    // Sem meta cadastrada, a aba só tem o cabeçalho.
    rows: goal
      ? [
          [
            money(goal.targetCents),
            text(GOAL_MODE_LABELS[goal.mode]),
            goal.mode === 'by_date' && goal.targetMonth
              ? month(goal.targetMonth)
              : money(goal.monthlyAmountCents),
            money(invested),
            money(Math.max(goal.targetCents - invested, 0)),
          ],
        ]
      : [],
  }
}

function roomsSheet(data: ExportData): ExportSheet {
  return {
    name: 'Cômodos',
    columns: [
      { header: 'Cômodo', width: 22 },
      { header: 'Item', width: 30 },
      { header: 'Tipo', width: 12 },
      { header: 'Prioridade', width: 12 },
      { header: 'Status', width: 12 },
      { header: 'Valor', width: 16 },
      { header: 'Link', width: 40 },
    ],
    rows: data.items.map((item) => [
      text(item.roomName),
      text(item.name),
      text(KIND_LABELS[item.kind]),
      text(PRIORITY_LABELS[item.priority]),
      text(item.purchased ? 'Comprado' : 'Pendente'),
      money(item.amountCents),
      text(item.url),
    ]),
  }
}

function quotesSheet(data: ExportData): ExportSheet {
  return {
    name: 'Orçamentos',
    columns: [
      { header: 'Cômodo', width: 22 },
      { header: 'Item', width: 30 },
      { header: 'Fornecedor', width: 24 },
      { header: 'Valor', width: 16 },
      { header: 'Link', width: 40 },
    ],
    rows: data.quotes.map((quote) => [
      text(quote.roomName),
      text(quote.itemName),
      text(quote.supplier),
      money(quote.amountCents),
      text(quote.url),
    ]),
  }
}

/** As seis abas do arquivo, na ordem de `SHEET_NAMES`. */
export function buildExportSheets(data: ExportData): ExportSheet[] {
  return [
    accountsSheet(data),
    entriesSheet(data),
    closuresSheet(data),
    goalSheet(data),
    roomsSheet(data),
    quotesSheet(data),
  ]
}

/** Nome do arquivo baixado: `nosso-lar-AAAA-MM-DD.xlsx`. */
export function exportFileName(isoDate: string): string {
  return `nosso-lar-${isoDate}.xlsx`
}
