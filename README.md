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
npm run dev
```

Abre em http://localhost:3333.

O npm 12 bloqueia scripts de instalação por padrão. Os pacotes que precisam deles
(`better-sqlite3`, `esbuild` e `@swc/core`) já estão liberados em `allowScripts` no
`package.json`.

## Testes

```sh
npm test                    # todos
node ace test unit          # só os unitários
```

## Onde está cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `app/utils/money.ts` | Centavos inteiros: leitura e formatação de reais |
| `app/services/closure_reconciliation.ts` | Regra de conferência do fechamento mensal |
| `tests/unit/` | Testes das regras puras |
| `inertia/pages/` | Telas React |
| `inertia/components/` | Componentes visuais (cartão de conta, gráfico, navegação) |
| `app/services/demo_data.ts` | Dados fictícios das telas, até os módulos reais existirem |
| `docs/` | Decisões, pontos em aberto, design e spec dos 8 módulos |
