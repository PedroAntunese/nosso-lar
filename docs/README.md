# Nosso Lar — documentação

App do casal para controlar o dinheiro guardado para o apartamento: contas, lançamentos,
fechamento mensal, meta e os cômodos a mobiliar.

## Índice

- [Decisões](decisoes.md): o que já está fechado e por quê
- [Pontos em aberto](pontos-em-aberto.md): o que falta decidir, em ordem de importância
- [Design](design.md): direção visual, tokens e componentes
- [Deploy no Render](deploy-render.md): Render grátis + Supabase (banco e fotos), limites e backup
- Módulos
  1. [Casal e acesso](modulos/01-casal-e-acesso.md)
  2. [Contas](modulos/02-contas.md)
  3. [Lançamentos](modulos/03-lancamentos.md)
  4. [Fechamento mensal](modulos/04-fechamento-mensal.md)
  5. [Meta](modulos/05-meta.md)
  6. [Cômodos](modulos/06-comodos.md)
  7. [Painel](modulos/07-painel.md)
  8. [Exportação](modulos/08-exportacao.md)

## Stack

| Camada | Escolha |
| --- | --- |
| Backend | AdonisJS 6 (TypeScript) |
| Frontend | Inertia + React (sem SSR) |
| Banco | SQLite em dev e testes; Postgres (Supabase) em produção, via Lucid |
| Fotos | Disco local em dev; Supabase Storage (S3, bucket privado) em produção; sempre servidas por rota autenticada |
| Cliente | PWA instalável, com consulta offline |
| Hospedagem (v1) | Render (plano gratuito) + Supabase (grátis), para demonstração e testes |

O repositório é separado do app de casamento.

## Convenções transversais

- **Dinheiro em centavos inteiros.** Nunca `float`. Toda conversão passa por `app/utils/money.ts`.
- **Mês de competência** é representado como `YYYY-MM` (string), por conta.
- **Regras de negócio como funções puras** em `app/services`, testadas sem banco. Controllers só
  carregam dados, chamam a regra e persistem.
- Nomes de código em inglês; textos da interface e documentação em português.

## Ordem de construção

1. `money.ts` e a regra de conferência (`closure_reconciliation.ts`), com testes: maior risco e
   não depende de nenhum ponto em aberto.
2. Casal e acesso, contas e lançamentos.
3. Fechamento mensal (usa a regra do passo 1).
4. Meta e painel.
5. Cômodos.
6. Exportação e PWA offline.
