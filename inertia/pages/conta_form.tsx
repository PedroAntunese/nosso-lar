import { Head, useForm } from '@inertiajs/react'
import type { InferPageProps } from '@adonisjs/inertia/types'
import { Check } from 'lucide-react'
import type { FormEvent } from 'react'
import type AccountsController from '#controllers/accounts_controller'
import { ACCOUNT_GRADIENTS } from '~/components/account_card'
import { AppShell, ScreenHeader } from '~/components/app_shell'
import { FormField } from '~/components/form_field'

type CreateProps = InferPageProps<AccountsController, 'create'>
type EditProps = InferPageProps<AccountsController, 'edit'>
type Props = CreateProps | EditProps

const COLOR_NAMES = { violet: 'Violeta', emerald: 'Esmeralda', blue: 'Azul' } as const

/** `123456` -> `1.234,56`, para preencher o campo de saldo inicial. */
function centsToField(cents: number): string {
  const reais = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${reais},${String(cents % 100).padStart(2, '0')}`
}

export default function ContaForm({ account, defaultTrackingSince, openingLocked, colors }: Props) {
  const form = useForm({
    name: account?.name ?? '',
    institution: account?.institution ?? '',
    color: account?.color ?? 'violet',
    openingBalance: account ? centsToField(account.openingBalanceCents) : '',
    trackingSince: defaultTrackingSince,
  })
  const { data, setData, processing, errors } = form
  // `form` não é um campo: guarda os bloqueios gerais (ex.: mês fechado).
  const formError = (errors as Record<string, string | undefined>).form
  const editing = account !== null

  function submit(event: FormEvent) {
    event.preventDefault()
    // Com mês fechado, saldo inicial e mês de início ficam como estão (D21).
    form.transform((values) =>
      openingLocked
        ? { name: values.name, institution: values.institution, color: values.color }
        : values
    )
    if (editing) form.put(`/contas/${account.id}`)
    else form.post('/contas')
  }

  return (
    <AppShell>
      <Head title={editing ? 'Editar conta' : 'Nova conta'} />
      <ScreenHeader
        title={editing ? 'Editar conta' : 'Nova conta'}
        backHref={editing ? `/contas/${account.id}` : '/contas'}
      />

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {formError && (
          <p
            role="alert"
            className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {formError}
          </p>
        )}

        <FormField
          label="Nome"
          name="name"
          placeholder="Ex.: PicPay"
          autoComplete="off"
          maxLength={40}
          value={data.name}
          onChange={(value) => setData('name', value)}
          error={errors.name}
        />
        <FormField
          label="Instituição (opcional)"
          name="institution"
          placeholder="Ex.: Cofrinho"
          autoComplete="off"
          maxLength={60}
          value={data.institution}
          onChange={(value) => setData('institution', value)}
          error={errors.institution}
        />

        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-muted">Cor do cartão</legend>
          <div role="radiogroup" className="grid grid-cols-3 gap-3">
            {colors.map((color) => {
              const active = data.color === color
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setData('color', color)}
                  className={`relative flex h-16 items-end rounded-2xl p-2.5 text-xs font-semibold text-white ring-offset-2 ring-offset-canvas ${ACCOUNT_GRADIENTS[color]} ${
                    active ? 'ring-2 ring-accent' : ''
                  }`}
                >
                  {COLOR_NAMES[color]}
                  {active && (
                    <Check className="absolute top-2 right-2 size-4" aria-hidden strokeWidth={3} />
                  )}
                </button>
              )
            })}
          </div>
          {errors.color && (
            <p role="alert" className="mt-1.5 text-xs text-danger">
              {errors.color}
            </p>
          )}
        </fieldset>

        <FormField
          label="Saldo inicial (R$)"
          name="openingBalance"
          inputMode="decimal"
          placeholder="0,00"
          autoComplete="off"
          disabled={openingLocked}
          value={data.openingBalance}
          onChange={(value) => setData('openingBalance', value)}
          error={errors.openingBalance}
        />
        <FormField
          label="Mês de início"
          name="trackingSince"
          type="month"
          disabled={openingLocked}
          value={data.trackingSince}
          onChange={(value) => setData('trackingSince', value)}
          error={errors.trackingSince}
        />
        <p className="-mt-2 text-xs text-muted">
          {openingLocked
            ? 'O saldo inicial e o mês de início não mudam depois que a conta tem um mês fechado.'
            : 'O saldo inicial é o que a conta já tinha no começo do mês de início. O saldo de agora é esse valor mais os lançamentos.'}
        </p>

        <button
          type="submit"
          disabled={processing}
          className="mt-2 h-14 rounded-full bg-brand text-[15px] font-semibold shadow-[0_8px_32px_-8px_#8b7cff] transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {processing ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar conta'}
        </button>
      </form>
    </AppShell>
  )
}
