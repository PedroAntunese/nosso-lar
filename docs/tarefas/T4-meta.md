# T4. Meta

Spec: `docs/modulos/05-meta.md`. Decisões D16 e D22. Use `account_balance.ts` e
`year_month.ts` da T1.

## Entregas

- `app/services/goal_projection.ts`, puro, com testes. Entrada: meta, modo, já investido, mês
  atual. Saída: falta, percentual (inteiro, 0–100), e
  - **por data-alvo:** meses restantes (do mês atual ao mês-alvo, inclusive) e valor por mês
    arredondado **para cima**; data vencida com valor faltando gera aviso;
  - **por valor mensal:** meses necessários (`⌈falta ÷ valor mensal⌉`) e mês previsto.
  - meta atingida quando já investido ≥ meta.
  Casos de teste: falta zero, data no mês atual, data vencida, valor mensal maior que a falta,
  divisão com resto.
- "Já investido" = soma dos saldos das contas **ativas** do casal (D22), calculada com
  `account_balance.ts`.
- Tela `/meta`: título, valor da meta, escolha do modo (controle segmentado) e o campo do modo
  (mês-alvo ou valor mensal). Prévia ao vivo do resultado enquanto edita.
- Painel: a barra de meta passa a usar dados reais e leva a `/meta` ao tocar. Sem meta
  cadastrada, mostra um convite "Defina a meta do apartamento". Mexa só no bloco da meta do
  painel (o resto é da T3 e da T7).

## Evidência específica
Prints: `/meta` nos dois modos, painel com meta e painel sem meta.
