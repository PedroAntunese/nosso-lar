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

- **Fechar mês** (`/contas/<id>/fechar/<YYYY-MM>`): mostra saldo inicial, aportes, rendimentos,
  saques e saldo esperado; pede o saldo do banco (`parseBRL`) e exibe a diferença ao vivo, em
  verde ("dentro da tolerância") ou em vermelho ("diferença acima de R$ 0,05"). O botão só
  habilita dentro da tolerância, mas quem decide é o servidor: ele recalcula tudo com
  `reconcileClosure` antes de gravar e ignora totais vindos da tela. Mês já fechado mostra o que
  ficou gravado; mês que não pode fechar mostra o motivo.
- **Botão "Fechar mês" do painel**: folha com **todas** as contas ativas e a situação de cada
  uma: "out/2026 em aberto" com o botão "Fechar mês" (leva à tela de fechamento), "Fechado até
  out/2026" ou "Nenhum mês terminou ainda". Abertas primeiro. Com duas ou mais abertas, cada uma
  ganha uma caixa de marcar (todas marcadas de início) e o botão "Fechar N contas juntas". Um
  contador no botão do painel mostra quantas estão abertas.
- **Fechar meses** (`/fechar-mes?contas=1,2`): um bloco por conta escolhida, com o mês pendente,
  os totais, o saldo esperado e o campo "saldo no banco", com a diferença ao vivo. O botão só
  libera quando todas batem. O servidor confere de novo cada uma com as mesmas regras do
  fechamento de uma conta (`prepareClosure` em `app/utils/closure_queries.ts`) e grava **todas
  numa transação, ou nenhuma**: se uma não bate, volta com o erro apontando a conta.
- **Detalhe da conta**: aviso "mês pronto para fechar" com atalho; em cada mês fechado, quem
  fechou, quando e o saldo do banco, mais o botão "Reabrir mês"; em mês reaberto, quem reabriu e
  quando. A reabertura pede confirmação listando os meses que serão reabertos juntos.

O histórico completo de fechamentos por conta fica no próprio detalhe da conta (um bloco por
mês), sem tela separada.

## Rotas

| Rota | O que faz |
| --- | --- |
| `GET /contas/:id/fechar/:month` | tela de fechamento |
| `POST /contas/:id/fechar/:month` | fecha o mês (corpo: `reportedBalance`, em reais) |
| `POST /contas/:id/reabrir/:month` | reabre o mês e os seguintes fechados |
| `GET /fechar-mes?contas=1,2` | fechar várias contas (sem `contas`: todas as pendentes) |
| `POST /fechar-mes` | fecha todas ou nenhuma (corpo: `items[]` com `accountId`, `month`, `reportedBalance`) |

Todas filtram pelo casal do usuário; conta de outro casal dá 404.

## Regras (`app/services/closure_flow.ts`, puras)

- **Próximo mês a fechar:** o mês de início da conta ou o primeiro mês sem fechamento.
- **Saldo inicial do mês:** saldo informado no fechamento do mês anterior; no mês de início, o
  saldo inicial da conta (D21).
- **Pode fechar?** Em ordem (D26); mês atual só a partir do último dia do mês, e mês futuro
  nunca; conta arquivada não tem pendência (D25); mês anterior ao início ou já fechado não fecha.
- **Pendência:** o próximo mês a fechar, desde que já possa ser fechado.
- **Reabertura em cascata (P01):** reabrir M reabre M e os meses seguintes fechados.

## Registro na linha única

A reabertura não apaga a linha: preenche `reopened_at` e `reopened_by` (nos meses reabertos em
cascata, com o mesmo instante e a mesma pessoa). Fechar de novo regrava os totais, `closed_at` e
`closed_by` na mesma linha e limpa `reopened_at` e `reopened_by` (P12). O mês está fechado
enquanto `reopened_at` é nulo.

## Decisões aplicadas

- Saldo inicial do primeiro mês vem da conta (D21).
- Meses fecham em ordem (D26). Reabertura em cascata: ver P01 em [pontos-em-aberto](../pontos-em-aberto.md).
