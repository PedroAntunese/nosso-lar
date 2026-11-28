# 5. Meta

## Objetivo

Mostrar quanto falta para o apartamento e quanto guardar por mês.

## Regras (D16)

O casal define o **valor da meta** e escolhe um modo:

### Por data-alvo

- O casal informa a data-alvo.
- `falta = meta − já investido`
- `por mês = falta ÷ meses restantes`, arredondado **para cima** em centavos (para não ficar
  aquém).
- Meses restantes contam o mês atual até o mês da data-alvo, inclusive. Data no passado com valor
  faltando: o app avisa que a data venceu.

### Por valor mensal

- O casal informa quanto guarda por mês, sem data.
- `meses = ⌈falta ÷ valor mensal⌉`; o app mostra o mês previsto para atingir a meta.
- Sem considerar rendimento futuro na projeção (simples e conservador).

### Comum

- Se `já investido ≥ meta`, a meta está atingida.
- O casal pode trocar de modo a qualquer momento.
- Cálculo como função pura em `app/services/goal_projection.ts`, com testes.

## Modelo

- `goals`: `id`, `couple_id`, `target_cents`, `mode` (`by_date` | `by_monthly_amount`),
  `target_month` (`YYYY-MM`, se por data), `monthly_amount_cents` (se por valor), timestamps

O banco garante um `goals` por casal, `target_cents > 0` e `mode` em
`by_date | by_monthly_amount`. Qual campo é obrigatório em cada modo é validado pelo app (T4).

## Implementação (T4)

- `app/services/goal_projection.ts`: `projectGoal`, função pura. Devolve `status` (`achieved`,
  `overdue` ou `on_track`), falta, percentual inteiro (para baixo; 100 só ao atingir) e, por modo,
  `monthsLeft` + `monthlyNeededCents` ou `monthsNeeded` + `projectedMonth`. A tela `/meta` importa a
  mesma função para a prévia ao vivo.
- Rotas: `GET /meta` (tela) e `PUT /meta` (cria ou troca a meta do casal e volta ao painel).
- Validação em `app/validators/goal.ts`: o campo do modo escolhido é obrigatório; o do outro modo é
  descartado.
- O painel recebe `goal` (com a projeção) ou `null`; sem meta, mostra o convite "Defina a meta do
  apartamento". Provisórios P15 a P19 em [pontos-em-aberto.md](../pontos-em-aberto.md).

## Telas

- Configurar meta: valor, modo e o campo do modo escolhido
- Bloco no painel: barra de progresso, quanto falta, valor por mês ou mês previsto; leva a `/meta`

## Decisões aplicadas

- "Já investido" é o total guardado: soma dos saldos das contas ativas (D22).
