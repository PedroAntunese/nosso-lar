import type { GoalProjection } from '../../app/services/goal_projection.js'
import { formatBRL, monthLabel } from '~/lib/format'

/** Nome da meta nas telas (provisório P15: a meta não tem título próprio). */
export const GOAL_TITLE = 'Meta do apartamento'

const strong = 'font-medium text-ink'

/** Singular ou plural: `1 mês`, `3 meses`. */
export function monthsText(count: number): string {
  return count === 1 ? '1 mês' : `${count} meses`
}

/** Versão curta, para o painel: só quanto falta (ou que a meta foi atingida). */
export function GoalRemaining({ projection }: { projection: GoalProjection }) {
  if (projection.status === 'achieved') {
    return <span className={strong}>Meta atingida!</span>
  }
  return (
    <>
      Faltam <span className={strong}>{formatBRL(projection.remainingCents)}</span>
    </>
  )
}

/**
 * Frase com o resultado da projeção, na prévia de `/meta`:
 * quanto falta e o valor por mês (data-alvo) ou o mês previsto (valor mensal).
 */
export function GoalSentence({
  projection,
  targetMonth,
}: {
  projection: GoalProjection
  targetMonth: string | null
}) {
  if (projection.status === 'achieved') {
    return <span className={strong}>Meta atingida! Vocês já guardaram o valor todo.</span>
  }

  const remaining = (
    <>
      Faltam <span className={strong}>{formatBRL(projection.remainingCents)}</span>
    </>
  )

  if (projection.status === 'overdue') {
    return (
      <>
        {remaining} ·{' '}
        <span className="font-medium text-danger">
          a data-alvo ({targetMonth && monthLabel(targetMonth)}) já passou
        </span>
      </>
    )
  }

  if (projection.mode === 'by_date') {
    return (
      <>
        {remaining} · <span className={strong}>{formatBRL(projection.monthlyNeededCents!)}</span>
        /mês até {targetMonth && monthLabel(targetMonth)}
      </>
    )
  }

  return (
    <>
      {remaining} · previsto para{' '}
      <span className={strong}>{monthLabel(projection.projectedMonth!)}</span> (
      {monthsText(projection.monthsNeeded!)})
    </>
  )
}
