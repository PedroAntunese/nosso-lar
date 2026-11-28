# 8. Exportação

## Objetivo

Baixar os dados do casal numa planilha, para backup ou análise fora do app (D20).

## Conteúdo

Um arquivo `.xlsx` com uma aba por assunto:

| Aba | Colunas |
| --- | --- |
| Contas | nome, instituição, saldo atual, arquivada |
| Lançamentos | data, conta, tipo, valor, observação, quem lançou |
| Fechamentos | conta, mês, saldo inicial, aportes, rendimentos, saques, esperado, informado, diferença, fechado por, fechado em |
| Meta | valor, modo, data-alvo ou valor mensal, já investido, falta |
| Cômodos | cômodo, item, tipo, prioridade, status, valor, link |
| Orçamentos | cômodo, item, fornecedor, valor, link |

## Regras

- Valores convertidos de centavos para reais **só na saída**, como número com 2 casas e formato
  de moeda, para a planilha somar corretamente.
- Datas como data da planilha, não texto.
- Só os dados do casal de quem exporta.
