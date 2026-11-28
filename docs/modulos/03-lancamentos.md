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

- Formulário rápido: conta, tipo, valor, data (padrão hoje), observação
- Lista por conta e mês, com totais por tipo

## Decisões aplicadas

- Nenhuma operação pode deixar o saldo da conta negativo: saque maior que o saldo é bloqueado (D23).
- Não existe conta "não recebe aportes" (D24).
- Lançamento só com internet (D27). Não há lançamento antes do mês de início da conta (D21).
