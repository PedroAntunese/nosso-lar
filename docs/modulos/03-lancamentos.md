# 3. Lançamentos

## Objetivo

Registrar manualmente toda movimentação de cada conta.

## Regras

- Três tipos (D10):
  - **aporte**: dinheiro que o casal coloca;
  - **rendimento**: o que a conta rendeu;
  - **saque**: dinheiro que sai.
- Valor sempre **positivo** em centavos; o tipo define o sinal no cálculo.
- Vários rendimentos por conta no mesmo mês (D11).
- Cada lançamento tem data; o mês de competência (`YYYY-MM`) sai da data.
- Lançamento em mês **fechado** é bloqueado: criar, editar e excluir (D14).
- Registra quem lançou.

## Modelo

- `entries`: `id`, `account_id`, `type` (`deposit` | `yield` | `withdrawal`), `amount_cents`
  (inteiro > 0), `occurred_on` (data), `note`, `created_by`, timestamps

O banco garante `amount_cents > 0` e `type` em `deposit | yield | withdrawal`. Há índice em
(`account_id`, `occurred_on`). `occurred_on` é um dia (`YYYY-MM-DD`), sem fuso. O saldo e a
validação de saldo negativo (D23) são funções puras em `app/services/account_balance.ts`:
`computeBalance` e `balanceAfter`.

## Telas

- Folha que sobe de baixo (`inertia/components/entry_sheet.tsx`): conta, tipo, valor (aceita
  `1.234,56`), data (padrão hoje) e observação. Abre pelos botões Aporte, Rendimento e Saque do
  painel (tipo já escolhido) e pelo detalhe da conta. Ao editar, a conta não muda e há "Excluir
  lançamento" com confirmação.
- Lista por conta e mês, com totais por tipo, no detalhe da conta (`/contas/<id>`). Linhas de mês
  fechado não abrem para edição.

Rotas: `POST /lancamentos`, `PUT /lancamentos/:id`, `DELETE /lancamentos/:id`. Lançamento ou
conta de outro casal responde 404.

## Regras no servidor

`checkEntryOperation` (`app/services/entry_rules.ts`, função pura), nesta ordem:

1. conta arquivada bloqueia tudo (D25);
2. o mês do lançamento antigo (editar, excluir) e o do novo (criar, editar) precisam estar
   abertos (D14), consultando `monthly_closures` sem `reopened_at` (P12);
3. a data do lançamento novo não pode ser anterior ao mês de início da conta (D21);
4. o saldo depois da operação não pode ficar negativo (D23, P09).

O valor chega como texto em reais, é lido por `parseBRL` e gravado em centavos inteiros
(`app/validators/entry.ts`). Bloqueios voltam como erro no campo `occurredOn` (mês fechado ou data
antes do início), `amount` (saldo) ou `form` (conta arquivada).

## Decisões aplicadas

- Nenhuma operação pode deixar o saldo da conta negativo: saque maior que o saldo é bloqueado (D23).
- Não existe conta "não recebe aportes" (D24).
- Lançamento só com internet (D27). Não há lançamento antes do mês de início da conta (D21).
