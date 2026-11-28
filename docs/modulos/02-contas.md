# 2. Contas

## Objetivo

Cadastrar onde o dinheiro está guardado e mostrar o saldo de cada lugar.

## Regras

- Cadastro livre: nome (ex.: "PicPay"), instituição opcional, cor ou ícone (D09).
- O saldo **não é digitado**: é a soma dos lançamentos (aportes + rendimentos − saques), mais o
  saldo inicial, se houver (ponto 1).
- Uma conta pode ser arquivada (comportamento em aberto, ponto 4).

## Modelo

- `accounts`: `id`, `couple_id`, `name`, `institution`, `color`, `archived_at`, timestamps
- Saldo inicial: colunas `opening_balance_cents` (inteiro ≥ 0) e `tracking_since` (`YYYY-MM`) em `accounts` (D21).

O banco garante `color` em `violet | emerald | blue` e `opening_balance_cents ≥ 0`. A conta
nunca é excluída; se um dia for, os lançamentos e fechamentos vão junto (`ON DELETE CASCADE`).

## Telas

- Lista de contas com saldo atual e status do último mês (aberto ou fechado)
- Detalhe da conta: lançamentos por mês e histórico de fechamentos

## Decisões aplicadas

- Saldo inicial e mês de início na conta: colunas `opening_balance_cents` e `tracking_since` (D21).
- Arquivar exige saldo zero; arquivada some do painel e dos fechamentos, não recebe lançamentos e pode ser desarquivada (D25).
