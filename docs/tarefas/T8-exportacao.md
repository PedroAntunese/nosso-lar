# T8. Exportação para planilha

Spec: `docs/modulos/08-exportacao.md`. Decisão D20.

## Entregas

- `GET /exportar`: baixa `nosso-lar-AAAA-MM-DD.xlsx` com as abas da spec, só com dados do casal
  logado. Biblioteca: `exceljs`.
- Montagem das linhas em função pura (`app/services/export_rows.ts`) com testes; o controller só
  escreve o arquivo.
- Valores convertidos de centavos para número com 2 casas **só na saída**, com formato de moeda
  brasileira; datas como data da planilha.
- Acesso: item "Exportar planilha" no menu "…" da tela Evolução.
- Teste funcional: a resposta é um `.xlsx` válido, com as abas esperadas, e um casal não exporta
  dados de outro (abra o arquivo com `exceljs` no teste).

## Evidência específica
Lista das abas e das primeiras linhas de cada uma, lidas do arquivo gerado com o seeder.
