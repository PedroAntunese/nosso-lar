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

## Implementação (T8)

- Rota: `GET /exportar` (exige login) baixa `nosso-lar-AAAA-MM-DD.xlsx`. Acesso pelo item
  "Exportar planilha" do menu "…" da tela Evolução. Biblioteca: `exceljs`.
- `app/services/export_rows.ts` (função pura, com testes) monta as linhas das seis abas;
  `ExportsController` só carrega os dados do casal e escreve o arquivo. Cabeçalho em negrito e
  congelado.
- Valores em reais com formato `"R$" #,##0.00`; datas `dd/mm/aaaa`; meses `mm/aaaa`; "fechado em"
  `dd/mm/aaaa hh:mm`. A aba Meta tem uma linha (ou só o cabeçalho, sem meta); a coluna "data-alvo ou
  valor mensal" traz a data no modo por data-alvo e o valor no modo por valor mensal.
- Ordens: contas por criação; lançamentos por data; fechamentos por conta e mês; cômodos e itens
  pela ordem da lista; orçamentos por item.
- Escolhas provisórias: P30 a P33 em [pontos-em-aberto.md](../pontos-em-aberto.md).
