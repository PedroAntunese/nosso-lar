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

O banco garante `color` no formato `#rrggbb` (minúsculo) e `opening_balance_cents ≥ 0`. A
cor é livre (seletor de cor, com seis atalhos); o cartão desenha o gradiente a partir dela
(`app/utils/card_color.ts`). A migração `1795900000011` converteu `violet`, `emerald` e `blue`
nas cores equivalentes. A conta
nunca é excluída; se um dia for, os lançamentos e fechamentos vão junto (`ON DELETE CASCADE`).

## Telas

- `/contas`: lista de contas ativas (cartão com saldo e último mês fechado), total, botão
  "Adicionar conta" e seção recolhida "Arquivadas".
- `/contas/nova` e `/contas/<id>/editar`: nome, instituição, cor (3 gradientes), saldo inicial e
  mês de início. Com mês fechado, saldo inicial e mês de início ficam travados (D21).
- `/contas/<id>`: cartão da conta, "Novo lançamento" e, por mês, totais por tipo, situação
  (aberto ou fechado) e os lançamentos. Aparecem o mês atual, os meses com lançamentos e os
  meses fechados. Também arquiva (com saldo zero) e desarquiva.

Rotas: `GET /contas`, `GET /contas/nova`, `POST /contas`, `GET /contas/:id`,
`GET /contas/:id/editar`, `PUT /contas/:id`, `POST /contas/:id/arquivar`,
`POST /contas/:id/desarquivar`. Conta de outro casal responde 404.

## Regras de edição e arquivamento

Funções puras em `app/services/account_rules.ts`:

- `checkAccountUpdate`: saldo inicial e mês de início só mudam sem mês fechado; o início não pode
  ficar depois do lançamento mais antigo; o novo saldo inicial não pode deixar o saldo negativo;
  conta arquivada não é editada (P11).
- `checkArchive`: só arquiva com saldo zero (D25).

O extrato por mês é `buildStatement` em `app/services/account_statement.ts`. O saldo de cada
conta vem de `computeBalance`, somando os lançamentos agrupados por tipo
(`app/utils/account_queries.ts`).

## Decisões aplicadas

- Saldo inicial e mês de início na conta: colunas `opening_balance_cents` e `tracking_since` (D21).
- Arquivar exige saldo zero; arquivada some do painel e dos fechamentos, não recebe lançamentos e pode ser desarquivada (D25).
