# Nosso Lar

App do casal para controlar o dinheiro do apartamento: contas, lançamentos, fechamento mensal,
meta e cômodos.

AdonisJS 6 · Inertia · React · TypeScript · SQLite. Documentação completa em [docs/](docs/README.md).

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

## Deploy (Oracle Cloud)

Scripts em `deploy/` e passo a passo em [docs/deploy-oracle.md](docs/deploy-oracle.md): servidor
Ubuntu 24.04 com Caddy (HTTPS automático via `<IP>.sslip.io`), SQLite e fotos em disco, deploy por
`deploy/deploy.sh` e backup diário.

## Testes

```sh
npm test                         # todos
npm test -- unit                 # só os unitários
npm test -- functional           # rotas e banco
npm test -- --files tests/unit/money.spec.ts   # um arquivo
```

`npm test` chama `bin/test.ts` direto. Não use `node ace test` para conferir o resultado: no
Windows ele às vezes sai com código 1 mesmo com todos os testes passando.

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
