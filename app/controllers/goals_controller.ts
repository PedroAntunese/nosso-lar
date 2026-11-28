import type { HttpContext } from '@adonisjs/core/http'
import Goal from '#models/goal'
import { currentCoupleId } from '#utils/couple'
import { findCoupleGoal, investedCents, thisMonth } from '#utils/goal_queries'
import { goalValidator } from '#validators/goal'

/** Meta do apartamento (módulo 05). Uma meta por casal; tudo filtrado pelo casal do usuário. */
export default class GoalsController {
  async show({ inertia, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const [goal, invested] = await Promise.all([findCoupleGoal(coupleId), investedCents(coupleId)])

    return inertia.render('meta', {
      goal: goal && {
        targetCents: goal.targetCents,
        mode: goal.mode,
        targetMonth: goal.targetMonth,
        monthlyAmountCents: goal.monthlyAmountCents,
      },
      investedCents: invested,
      currentMonth: thisMonth(),
    })
  }

  /** Cria ou troca a meta do casal. O campo do modo não escolhido é descartado. */
  async save({ request, response, auth }: HttpContext) {
    const coupleId = currentCoupleId({ auth })
    const data = await request.validateUsing(goalValidator)

    const values = {
      targetCents: data.target,
      mode: data.mode,
      targetMonth: data.mode === 'by_date' ? data.targetMonth! : null,
      monthlyAmountCents: data.mode === 'by_monthly_amount' ? data.monthlyAmount! : null,
    }
    await Goal.updateOrCreate({ coupleId }, values)

    return response.redirect('/')
  }
}
