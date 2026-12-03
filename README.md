# Nosso Lar

App do casal para controlar o dinheiro do apartamento: contas, lançamentos, fechamento mensal,
meta e cômodos.

AdonisJS 6 · Inertia · React · TypeScript · SQLite (dev) / Postgres (produção). Documentação completa em [docs/](docs/README.md).

## Rodando

Requer Node 20.6 ou mais novo.

```sh
npm install
cp .env.example .env
node ace generate:key
node ace migration:run
node ace db:seed --files database/seeders/demo_seeder.ts   # opcional: casal de demonstração
npm run dev
```

Abre em http://localhost:3333. O seeder cria o casal de demonstração (`demo@nossolar.app` e
`par@nossolar.app`, senha `nossolar123`) com 3 contas, lançamentos, fechamentos até out/2026 e a
meta. Rodar de novo não duplica nada. Sem o seeder, crie a conta em `/cadastro`.

O npm 12 bloqueia scripts de instalação por padrão. Os pacotes que precisam deles
(`better-sqlite3`, `esbuild` e `@swc/core`) já estão liberados em `allowScripts` no
`package.json`.

## Build de produção

```sh
NODE_ENV=production node ace build
```

O service worker do PWA (consulta offline) só é registrado no build de produção, e o Vite lê o
`NODE_ENV` do `.env`: sem `NODE_ENV=production`, o build sai sem o modo offline (P39).

## Deploy (Render + Supabase)

Produção no plano gratuito do Render, com o banco Postgres e as fotos no Supabase (o disco do
Render grátis é apagado a cada deploy). O `render.yaml` da raiz é o Blueprint; o passo a passo
está em [docs/deploy-render.md](docs/deploy-render.md).

Quem escolhe onde ficam os dados é o ambiente, e em dev nada muda:

| Variável | Padrão (dev e testes) | Produção |
| --- | --- | --- |
| `DB_CONNECTION` | `sqlite` (`tmp/`) | `pg`, com `DATABASE_URL` do Session pooler do Supabase (`DB_SSL_CA` opcional) |
| `DRIVE_DISK` | `fs` (`storage/uploads`) | `s3`, com `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` (Supabase Storage) |

`GET /saude` responde 200 sem login e sem tocar o banco (health check do Render).

## Testes

```sh
npm test                         # todos
npm test -- unit                 # só os unitários
npm test -- functional           # rotas e banco
npm test -- --files tests/unit/money.spec.ts   # um arquivo
```

`npm test` chama `bin/test.ts` direto. Não use `node ace test` para conferir o resultado: no
Windows ele às vezes sai com código 1 mesmo com todos os testes passando.

Para rodar a suíte contra um Postgres local, veja a seção 7 de [docs/deploy-render.md](docs/deploy-render.md).

Os testes funcionais usam um SQLite próprio (`tmp/test.sqlite3`, configurado em `.env.test`),
com as migrations rodando antes de tudo e cada teste dentro de uma transação desfeita no fim.
O servidor de teste sobe numa porta livre, então dois `npm test` ao mesmo tempo não colidem.
Factories em `database/factories/`.

## Onde está cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `app/utils/money.ts` | Centavos inteiros: leitura e formatação de reais |
| `app/utils/year_month.ts` | Mês `YYYY-MM`: validar, somar, diferença, mês de uma data |
| `app/utils/couple.ts` | `currentCoupleId(ctx)`: casal do usuário logado, para filtrar toda consulta |
| `app/services/account_balance.ts` | Saldo da conta e validação de saldo negativo (D23) |
| `app/models/` | Couple, User, Account, Entry, MonthlyClosure, Goal |
| `app/controllers/` | Um controller por área (painel, contas, evolução, cômodos) e o acesso (entrar, cadastro) |
| `database/` | Migrations, factories e `seeders/demo_seeder.ts` |
| `app/services/closure_reconciliation.ts` | Regra de conferência do fechamento mensal |
| `tests/unit/` | Testes das regras puras |
| `inertia/pages/` | Telas React |
| `inertia/components/` | Componentes visuais (cartão de conta, gráfico, navegação) |
| `app/services/evolution.ts` | Histórico do total guardado mês a mês (puro) |
| `database/demo/scenario.ts` | Cenário fictício que só o seeder de demonstração usa |
| `docs/` | Decisões, pontos em aberto, design e spec dos 8 módulos |
