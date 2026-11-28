# 4. Fechamento mensal

## Objetivo

Todo mês, por conta, conferir que o que o app calcula bate com o que o banco mostra, e travar o
mês.

## Conferência (D13)

```
esperado  = saldo inicial + aportes + rendimentos − saques
diferença = saldo informado − esperado
fecha se |diferença| ≤ 5 centavos (R$ 0,05)
```

- **Saldo inicial** do mês = saldo informado no fechamento do mês anterior da mesma conta. No
  primeiro mês acompanhado, vem do saldo inicial da conta (ponto 1) ou é zero.
- **Saldo informado** = o que o casal lê no app do banco no fim do mês.
- Implementado como função pura em `app/services/closure_reconciliation.ts`, sem banco, com testes
  unitários. Todos os valores em centavos inteiros.
- Se a diferença passar da tolerância, o mês **não fecha**. O app mostra a diferença e o casal
  corrige lançando o que faltou (ex.: um rendimento esquecido).

## Travamento e reabertura

- Mês fechado fica travado (D14).
- Reabrir (D15): destrava o mês. Antes de confirmar, o app lista os meses **seguintes** da mesma
  conta que estão fechados, porque o saldo inicial deles depende deste.
- Ao fechar de novo, a conferência roda outra vez.
- Fechamento e reabertura registram quem e quando.

## Modelo

- `monthly_closures`: `id`, `account_id`, `month` (`YYYY-MM`), `opening_balance_cents`,
  `deposits_cents`, `yields_cents`, `withdrawals_cents`, `expected_balance_cents`,
  `reported_balance_cents`, `difference_cents`, `closed_at`, `closed_by`, `reopened_at`,
  `reopened_by`
- Único por (`account_id`, `month`).
- Os totais ficam gravados para que o histórico não mude se algo for alterado depois da reabertura.

Na tabela, `closed_at` e `closed_by` são obrigatórios e `reopened_at` e `reopened_by` são nulos
enquanto o mês nunca foi reaberto. Como é uma linha por (`account_id`, `month`), a T6 decide como
registrar reabertura e novo fechamento sobre a mesma linha.

## Telas

- Fechar mês: mostra os totais calculados, pede o saldo do banco e exibe a diferença ao vivo
- Histórico de fechamentos por conta

## Decisões aplicadas

- Saldo inicial do primeiro mês vem da conta (D21).
- Meses fecham em ordem (D26). Reabertura em cascata: ver P01 em [pontos-em-aberto](../pontos-em-aberto.md).
