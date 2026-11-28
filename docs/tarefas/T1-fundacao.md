# T1. Fundação

Base de dados, login e utilitários que todas as outras tarefas usam. Specs:
`docs/modulos/01-casal-e-acesso.md`, `02-contas.md`, `03-lancamentos.md`,
`04-fechamento-mensal.md`, `05-meta.md`. Decisões D06–D16 e D21–D28.

## Entregas

### 1. Utilitário de mês
`app/utils/year_month.ts`, puro, com testes: validar `YYYY-MM`, somar/subtrair meses, diferença
em meses, mês de uma data `YYYY-MM-DD`, mês atual (recebendo a data de hoje como parâmetro, para
ser testável). Alias `#utils/*` já existe.

### 2. Saldo de conta
`app/services/account_balance.ts`, puro, com testes:
`computeBalance({ openingBalanceCents, entries })` → centavos, reaproveitando os tipos de
`closure_reconciliation.ts`. Também `balanceAfter(...)` para validar D23 (resultado negativo =
operação proibida). T3, T4, T6 e T7 vão usar isso.

### 3. Migrations e modelos Lucid
- `couples`
- `users`: adicionar `couple_id` (obrigatório) à tabela existente
- `accounts`: `couple_id`, `name`, `institution` (nulo), `color` (`violet` | `emerald` | `blue`),
  `opening_balance_cents` (inteiro ≥ 0, padrão 0), `tracking_since` (`YYYY-MM`),
  `archived_at` (nulo), timestamps
- `entries`: `account_id`, `type` (`deposit` | `yield` | `withdrawal`), `amount_cents` (> 0),
  `occurred_on` (data), `note` (nulo), `created_by` (user), timestamps. Índice em
  (`account_id`, `occurred_on`)
- `monthly_closures`: colunas da spec do módulo 4, único por (`account_id`, `month`)
- `goals`: colunas da spec do módulo 5, um por casal

Modelos com relações. Chaves estrangeiras com `ON DELETE` coerente (conta não é excluída, só
arquivada; lançamento some com a conta só se um dia existir exclusão de conta).

### 4. Login e cadastro (D28)
- Telas `/entrar` e `/cadastro` no visual do app (reaproveite o estilo de `boas_vindas.tsx`).
- Cadastro cria o usuário **e um casal novo** com ele dentro. (Entrar num casal existente é a T2.)
- `/sair` (POST).
- Todas as rotas do app passam a exigir login; `/boas-vindas`, `/entrar` e `/cadastro` são de
  visitante. Visitante em `/` vai para `/boas-vindas`; o botão de lá leva a `/cadastro`, com link
  "já tenho conta" para `/entrar`.
- `sharedData` do Inertia expõe o usuário logado (id, nome, e-mail, iniciais) e o casal (id,
  quantos membros). O avatar do painel passa a mostrar as iniciais reais.
- Helper para obter o `coupleId` do usuário logado, usado por todas as tarefas.

### 5. Controllers separados
Divida `app/controllers/app_pages_controller.ts` em um controller por área
(`dashboard_controller`, `accounts_controller`, `evolution_controller`, `rooms_controller`) e
ajuste `start/routes.ts`. As telas continuam usando `demo_data.ts` por enquanto: T3, T4 e T7
trocam pelos dados reais. Isso reduz conflitos de merge nas próximas tarefas.

### 6. Testes funcionais
- Instalar e configurar `@japa/api-client` (e o que precisar para sessão/Inertia nos testes).
- Banco de teste isolado: SQLite separado (ex.: `tmp/test.sqlite3` via `.env.test`) com
  migrations rodando no setup e limpeza entre testes (`testUtils.db()`).
- Factories para casal, usuário, conta e lançamento em `database/factories/`.
- Testes: cadastro cria casal; login/logout; rota protegida redireciona visitante; senha errada.

### 7. Seeder de demonstração
`database/seeders/demo_seeder.ts`: um casal com dois usuários (`demo@nossolar.app` e
`par@nossolar.app`, senha `nossolar123`), as três contas e os lançamentos equivalentes a
`demo_data.ts`, fechamentos até outubro/2026 e a meta. Rode-o no README em "Rodando".

## Fora do escopo
Convite por QR (T2), telas de contas/lançamentos (T3), meta (T4), cômodos (T5).

## Evidência específica
Prints de `/boas-vindas`, `/cadastro`, `/entrar` e do painel logado com as iniciais.
