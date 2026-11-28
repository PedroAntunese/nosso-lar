# T6. Fechamento mensal

Spec: `docs/modulos/04-fechamento-mensal.md`. Decisões D12–D15, D21, D25, D26 e o provisório
P01 de `docs/pontos-em-aberto.md`. Use `reconcileClosure`, `account_balance.ts` e
`year_month.ts`.

## Entregas

- `app/services/closure_flow.ts`, puro, com testes:
  - próximo mês a fechar de uma conta (mês de início, ou o mês seguinte ao último fechado);
  - saldo inicial do mês: saldo informado no fechamento anterior, ou saldo inicial da conta no
    mês de início (D21);
  - pode fechar? (em ordem, D26; mês atual só fecha a partir do último dia do mês ou depois;
    conta arquivada não tem pendência);
  - reabertura em cascata (P01): reabrir M reabre os meses seguintes fechados.
- Tela de fechamento `/contas/<id>/fechar/<YYYY-MM>`: totais do mês, campo "saldo no banco"
  (`parseBRL`), diferença ao vivo e estado "pode fechar"/"diferença acima de R$ 0,05". O
  servidor recalcula tudo com `reconcileClosure` antes de gravar, guardando os totais.
- Botão "Fechar mês" do painel: lista as contas com mês pendente e leva ao fechamento. Sem
  pendências, informa "Tudo fechado".
- Reabrir: no detalhe da conta, com confirmação que lista os meses que serão reabertos juntos.
- Registra quem fechou e reabriu, e quando.
- O bloqueio de lançamentos em mês fechado já existe (T3): garanta, com teste, que fechar trava e
  reabrir destrava.

## Evidência específica
Prints: tela de fechamento com diferença dentro e fora da tolerância, lista de pendências,
confirmação de reabertura.
