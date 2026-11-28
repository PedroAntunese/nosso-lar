# T3. Contas e lançamentos

Specs: `docs/modulos/02-contas.md`, `03-lancamentos.md`. Decisões D09–D11, D14, D21–D25, D27.
Use `account_balance.ts` e `year_month.ts` da T1.

## Entregas

### Contas
- `/contas`: lista de contas ativas com dados reais (cartões já existentes), total, e uma
  seção recolhida "Arquivadas".
- Criar e editar conta: nome, instituição, cor (3 gradientes), saldo inicial e mês de início
  (D21). Saldo inicial e mês de início só podem mudar enquanto a conta não tiver mês fechado.
- `/contas/<id>`: detalhe com saldo, lançamentos agrupados por mês (com totais por tipo) e
  situação de cada mês (aberto/fechado).
- Arquivar só com saldo zero; desarquivar (D25).

### Lançamentos
- Formulário de lançamento como **folha que sobe de baixo** (bottom sheet) no visual do app,
  aberto pelos botões Aporte, Rendimento e Saque do painel (tipo já escolhido) e pelo detalhe da
  conta. Campos: conta, tipo, valor (aceita `1.234,56` via `parseBRL`), data (padrão hoje),
  observação.
- Editar e excluir lançamento (no detalhe da conta).
- Regras no servidor, com testes:
  - valor > 0, em centavos;
  - data não pode ser anterior ao mês de início da conta (D21);
  - mês **fechado** bloqueia criar, editar e excluir (D14): consulte `monthly_closures`;
  - nenhuma operação pode deixar o saldo da conta negativo (D23);
  - conta arquivada não recebe lançamentos (D25).
- Painel: troque os **cartões de conta** e a lista de **lançamentos recentes** por dados reais.
  Não mexa no total, na meta nem na evolução (são da T4 e da T7), para evitar conflito.

## Fora do escopo
Fechar mês (T6). Botão "Fechar mês" do painel continua sem ação.

## Evidência específica
Prints: lista de contas, formulário de conta, detalhe da conta, folha de lançamento aberta e uma
mensagem de bloqueio (saque maior que o saldo).
