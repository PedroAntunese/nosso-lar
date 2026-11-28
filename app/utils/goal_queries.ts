import { DateTime } from 'luxon'
import Goal from '#models/goal'
import { projectGoal, type GoalProjection } from '#services/goal_projection'
import { balancesByAccount, coupleAccounts } from '#utils/account_queries'
import { sumCents, type Cents } from '#utils/money'
import { currentMonth } from '#utils/year_month'

/** Mês atual no fuso do servidor. */
export function thisMonth(): string {
  return currentMonth(DateTime.now().toISODate()!)
}

/** Meta do casal, ou `null` se ainda não foi definida. */
export function findCoupleGoal(coupleId: number): Promise<Goal | null> {
  return Goal.query().where('couple_id', coupleId).first()
}

/** "Já investido" (D22): soma dos saldos das contas ativas do casal. */
export async function investedCents(coupleId: number): Promise<Cents> {
  const accounts = await coupleAccounts(coupleId, { archived: false })
  const balances = await balancesByAccount(accounts)
  return sumCents([...balances.values()])
}

export interface GoalView {
  targetCents: Cents
  mode: Goal['mode']
  targetMonth: string | null
  monthlyAmountCents: Cents | null
  projection: GoalProjection
}

/** A meta do casal com a projeção já calculada, ou `null` sem meta. */
export async function goalView(
  coupleId: number,
  month: string = thisMonth()
): Promise<GoalView | null> {
  const goal = await findCoupleGoal(coupleId)
  if (!goal) return null

  const invested = await investedCents(coupleId)
  const common = { targetCents: goal.targetCents, investedCents: invested, currentMonth: month }
  const projection =
    goal.mode === 'by_date'
      ? projectGoal({ ...common, mode: 'by_date', targetMonth: goal.targetMonth! })
      : projectGoal({
          ...common,
          mode: 'by_monthly_amount',
          monthlyAmountCents: goal.monthlyAmountCents!,
        })

  return {
    targetCents: goal.targetCents,
    mode: goal.mode,
    targetMonth: goal.targetMonth,
    monthlyAmountCents: goal.monthlyAmountCents,
    projection,
  }
}
