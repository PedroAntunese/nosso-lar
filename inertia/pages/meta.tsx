import { Head, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { useMemo, type FormEvent } from 'react'
import type GoalsController from '#controllers/goals_controller'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { FormField } from '~/components/form_field'
import { GOAL_TITLE, GoalSentence } from '~/components/goal_summary'
import { ProgressBar } from '~/components/progress_bar'
import { Segmented } from '~/components/segmented'
import { centsToField, formatBRL, parseBRL } from '~/lib/format'
import {
  projectGoal,
  type GoalMode,
  type GoalProjection,
} from '../../app/services/goal_projection.js'
import { addMonths } from '../../app/utils/year_month.js'

type Props = InferPageProps<GoalsController, 'show'>

const MODES: { value: GoalMode; label: string }[] = [
  { value: 'by_date', label: 'Por data-alvo' },
  { value: 'by_monthly_amount', label: 'Por valor mensal' },
]

/** Lê um campo em reais; `null` se vazio, inválido ou ≤ 0 (a prévia só espera o resto do digitado). */
function positiveCents(text: string): number | null {
  try {
    const cents = parseBRL(text)
    return cents > 0 ? cents : null
  } catch {
    return null
  }
}

export default function Meta({ goal, investedCents, currentMonth }: Props) {
  const form = useForm({
    target: goal ? centsToField(goal.targetCents) : '',
    mode: (goal?.mode ?? 'by_date') as GoalMode,
    // Sem meta, sugere daqui a um ano.
    targetMonth: goal?.targetMonth ?? addMonths(currentMonth, 12),
    monthlyAmount: goal?.monthlyAmountCents ? centsToField(goal.monthlyAmountCents) : '',
  })
  const { data, setData, processing, errors } = form

  // Prévia ao vivo: o mesmo cálculo do servidor, a cada tecla.
  const projection = useMemo<GoalProjection | null>(() => {
    const targetCents = positiveCents(data.target)
    if (targetCents === null) return null
    const common = { targetCents, investedCents, currentMonth }
    if (data.mode === 'by_date') {
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(data.targetMonth)
        ? projectGoal({ ...common, mode: 'by_date', targetMonth: data.targetMonth })
        : null
    }
    const monthlyAmountCents = positiveCents(data.monthlyAmount)
    return monthlyAmountCents === null
      ? null
      : projectGoal({ ...common, mode: 'by_monthly_amount', monthlyAmountCents })
  }, [data.target, data.mode, data.targetMonth, data.monthlyAmount, investedCents, currentMonth])

  function submit(event: FormEvent) {
    event.preventDefault()
    // Só o campo do modo escolhido vai ao servidor.
    form.transform((values) => ({
      target: values.target,
      mode: values.mode,
      ...(values.mode === 'by_date'
        ? { targetMonth: values.targetMonth }
        : { monthlyAmount: values.monthlyAmount }),
    }))
    form.put('/meta')
  }

  return (
    <AppShell>
      <Head title="Meta" />
      <ScreenHeader title="Meta" backHref="/" />

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <p className="text-xs font-medium text-muted">{GOAL_TITLE}</p>

        <FormField
          label="Valor da meta (R$)"
          name="target"
          inputMode="decimal"
          placeholder="Ex.: 130.000,00"
          autoComplete="off"
          value={data.target}
          onChange={(value) => setData('target', value)}
          error={errors.target}
        />

        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Como calcular</p>
          <Segmented
            label="Modo da meta"
            value={data.mode}
            options={MODES}
            onChange={(mode) => setData('mode', mode)}
          />
        </div>

        {data.mode === 'by_date' ? (
          <FormField
            label="Mês-alvo"
            name="targetMonth"
            type="month"
            value={data.targetMonth}
            onChange={(value) => setData('targetMonth', value)}
            error={errors.targetMonth}
          />
        ) : (
          <FormField
            label="Quanto vocês guardam por mês (R$)"
            name="monthlyAmount"
            inputMode="decimal"
            placeholder="Ex.: 3.000,00"
            autoComplete="off"
            value={data.monthlyAmount}
            onChange={(value) => setData('monthlyAmount', value)}
            error={errors.monthlyAmount}
          />
        )}

        <section
          aria-label="Prévia"
          aria-live="polite"
          className="rounded-3xl border border-line bg-surface p-5"
        >
          <p className="text-xs text-muted">Já investido (soma das contas ativas)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatBRL(investedCents)}</p>
          {projection ? (
            <div className="mt-4">
              <div className="flex items-center gap-3">
                <ProgressBar percent={projection.percent} label={GOAL_TITLE} />
                <span className="text-sm font-semibold tabular-nums">{projection.percent}%</span>
              </div>
              <p className="mt-3 text-sm text-muted">
                <GoalSentence
                  projection={projection}
                  targetMonth={data.mode === 'by_date' ? data.targetMonth : null}
                />
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Preencha os campos para ver quanto falta e o resultado.
            </p>
          )}
        </section>

        <button
          type="submit"
          disabled={processing}
          className="mt-2 h-14 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {processing ? 'Salvando…' : 'Salvar meta'}
        </button>
      </form>
    </AppShell>
  )
}
