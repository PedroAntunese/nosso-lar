/**
 * Dados FICTÍCIOS para o protótipo visual.
 *
 * Alimentam as telas enquanto os módulos de contas, lançamentos, fechamento e
 * meta não existem no banco. Os números são determinísticos e coerentes com a
 * regra de conferência: o total de cada mês é o do mês anterior + aportes +
 * rendimentos − saques. Apagar este arquivo quando os módulos reais chegarem.
 */

import type { EntryType } from '#services/closure_reconciliation'
import type { Cents } from '#utils/money'

export type AccountColor = 'violet' | 'emerald' | 'blue'
export type Author = 'you' | 'partner'

export interface DemoAccount {
  id: number
  name: string
  institution: string
  color: AccountColor
  balanceCents: Cents
  /** Último mês fechado, `YYYY-MM`. */
  lastClosedMonth: string
}

export interface DemoEntry {
  id: number
  accountId: number
  accountName: string
  type: EntryType
  title: string
  amountCents: Cents
  /** `YYYY-MM-DD` */
  occurredOn: string
  author: Author
}

export interface DemoMonth {
  /** `YYYY-MM` */
  month: string
  totalCents: Cents
  depositsCents: Cents
  yieldsCents: Cents
  withdrawalsCents: Cents
}

export interface DemoGoal {
  title: string
  targetCents: Cents
  savedCents: Cents
  remainingCents: Cents
  /** `YYYY-MM` */
  targetMonth: string
  monthsLeft: number
  monthlyNeededCents: Cents
  /** 0 a 100, inteiro. */
  percent: number
}

export interface DemoSnapshot {
  today: string
  totalCents: Cents
  accounts: DemoAccount[]
  entries: DemoEntry[]
  history: DemoMonth[]
  goal: DemoGoal
}

const TODAY = '2026-11-27'
const FIRST_MONTH = '2025-06'
const LAST_MONTH = '2026-11'
/** Dinheiro que a conta antiga já tinha antes do acompanhamento começar. */
const OPENING_TOTAL: Cents = 15_000_00

const ACCOUNTS: Omit<DemoAccount, 'balanceCents' | 'lastClosedMonth'>[] = [
  { id: 1, name: 'PicPay', institution: 'Cofrinho', color: 'violet' },
  { id: 2, name: 'Reserva CDB', institution: 'Banco Inter', color: 'emerald' },
  { id: 3, name: 'Conta antiga', institution: 'Poupança', color: 'blue' },
]

function addMonths(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm)
}

/** Saques pontuais, por índice do mês. */
const WITHDRAWALS: Record<number, { title: string; amountCents: Cents; accountId: number }> = {
  6: { title: 'Taxa de avaliação do imóvel', amountCents: 850_00, accountId: 2 },
  13: { title: 'Sinal dos móveis planejados', amountCents: 1_500_00, accountId: 1 },
}

export function demoSnapshot(): DemoSnapshot {
  const accountName = (id: number) => ACCOUNTS.find((a) => a.id === id)!.name
  const entries: DemoEntry[] = []
  const history: DemoMonth[] = []
  let total = OPENING_TOTAL
  let nextId = 1

  const monthCount = monthsBetween(FIRST_MONTH, LAST_MONTH) + 1
  for (let i = 0; i < monthCount; i++) {
    const month = addMonths(FIRST_MONTH, i)
    const isCurrent = month === LAST_MONTH
    const monthEntries: DemoEntry[] = []
    const push = (
      day: number,
      accountId: number,
      type: EntryType,
      title: string,
      amountCents: Cents,
      author: Author
    ) => {
      // Fevereiro não tem dia 30: o dia nunca passa do último do mês.
      const [year, monthNumber] = month.split('-').map(Number)
      const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
      const occurredOn = `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`
      if (occurredOn > TODAY) return
      monthEntries.push({
        id: nextId++,
        accountId,
        accountName: accountName(accountId),
        type,
        title,
        amountCents,
        occurredOn,
        author,
      })
    }

    push(5, 1, 'deposit', 'Aporte mensal', 1_500_00 + (i % 3) * 250_00, 'you')
    push(10, 2, 'deposit', 'Aporte mensal', 1_200_00 + ((i + 1) % 4) * 150_00, 'partner')

    const withdrawal = WITHDRAWALS[i]
    if (withdrawal) {
      push(15, withdrawal.accountId, 'withdrawal', withdrawal.title, withdrawal.amountCents, 'you')
    }

    // Rendimento de ~0,85% ao mês sobre o total, dividido em dois lançamentos.
    const yieldTotal = Math.floor((total * 85) / 10_000)
    const picpayYield = Math.floor((yieldTotal * 45) / 100)
    push(isCurrent ? 25 : 28, 1, 'yield', 'Rendimento', picpayYield, 'you')
    push(isCurrent ? 26 : 30, 3, 'yield', 'Rendimento', yieldTotal - picpayYield, 'partner')

    const sum = (type: EntryType) =>
      monthEntries.filter((e) => e.type === type).reduce((acc, e) => acc + e.amountCents, 0)
    const depositsCents = sum('deposit')
    const yieldsCents = sum('yield')
    const withdrawalsCents = sum('withdrawal')
    total = total + depositsCents + yieldsCents - withdrawalsCents

    history.push({ month, totalCents: total, depositsCents, yieldsCents, withdrawalsCents })
    entries.push(...monthEntries)
  }

  const picpay = Math.round((total * 46) / 100)
  const cdb = Math.round((total * 30) / 100)
  const balances = [picpay, cdb, total - picpay - cdb]
  const accounts: DemoAccount[] = ACCOUNTS.map((account, index) => ({
    ...account,
    balanceCents: balances[index],
    lastClosedMonth: addMonths(LAST_MONTH, -1),
  }))

  const targetCents = 130_000_00
  const targetMonth = '2028-06'
  const remainingCents = Math.max(targetCents - total, 0)
  const monthsLeft = monthsBetween(LAST_MONTH, targetMonth) + 1
  const goal: DemoGoal = {
    title: 'Entrada do apartamento',
    targetCents,
    savedCents: total,
    remainingCents,
    targetMonth,
    monthsLeft,
    monthlyNeededCents: Math.ceil(remainingCents / monthsLeft),
    percent: Math.min(100, Math.floor((total * 100) / targetCents)),
  }

  entries.sort((a, b) =>
    a.occurredOn === b.occurredOn ? b.id - a.id : a.occurredOn < b.occurredOn ? 1 : -1
  )

  return { today: TODAY, totalCents: total, accounts, entries, history, goal }
}
