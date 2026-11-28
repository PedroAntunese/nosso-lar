# Tarefas: regras comuns

Leia este arquivo inteiro antes da sua tarefa. Depois leia `docs/README.md`, `docs/decisoes.md`,
`docs/design.md` e a spec do módulo que a sua tarefa cita.

## Ordem

| Tarefa | Depende de |
| --- | --- |
| [T1. Fundação](T1-fundacao.md) | — |
| [T2. Convite por QR](T2-convite-qr.md) | T1 |
| [T3. Contas e lançamentos](T3-contas-lancamentos.md) | T1 |
| [T4. Meta](T4-meta.md) | T1 |
| [T5. Cômodos](T5-comodos.md) | T1 |
| [T6. Fechamento mensal](T6-fechamento.md) | T3 |
| [T7. Painel e Evolução reais](T7-painel-evolucao.md) | T3, T4, T6 |
| [T8. Exportação](T8-exportacao.md) | T3, T5, T6 |
| [T9. PWA](T9-pwa.md) | T7 |
| [R. Revisão](R-revisao.md) | todas |

## Preparar o worktree

Cada tarefa roda no seu próprio worktree, sem `node_modules` nem `.env`:

```sh
npm install
cp .env.example .env
node ace generate:key
node ace migration:run
```

O `package.json` já libera os scripts de instalação de `better-sqlite3`, `esbuild` e `@swc/core`
(`allowScripts`). Se um pacote novo precisar de script de instalação, aprove só ele com
`npm install-scripts approve <pacote>` e diga no relatório.

Se subir o servidor, use a porta da sua tarefa (`PORT=334N`, onde N é o número da tarefa; R usa
3349) e derrube o servidor antes de terminar.

Avisos descobertos pelas tarefas anteriores:

- No navegador do Orca, cookies de `localhost` e `127.0.0.1` são compartilhados entre as portas
  de todos os worktrees e causam falsos erros de CSRF e de login. Abra o app por um nome só seu:
  `http://tN.localhost:334N` (ex.: `t4.localhost:3344`).
- Outros workers rodam testes ao mesmo tempo. Se `npm test` acusar porta em uso, rode com
  `PORT=334N npm test`.
- Prints vão em `docs/prints/tN/` (versionados), não em `tmp/`.
- Numere seus provisórios na faixa da sua tarefa, para não colidir no merge: T4 usa P15–P19,
  T6 P20–P24, T7 P25–P29, T8 P30–P34, T9 P35–P39.

## Regras

- **Não** faça push, **não** abra PR e **não** mexa na branch `main`. Faça commits só na sua
  branch.
- **Não** altere `docs/decisoes.md`. Se algo não estiver definido, escolha a opção mais
  conservadora, siga em frente e registre como provisório em `docs/pontos-em-aberto.md`
  (formato no arquivo). Pergunte ao coordenador só se a dúvida bloquear a tarefa inteira.
- Dinheiro sempre em **centavos inteiros** (`app/utils/money.ts`). Nada de `float`.
- Regra de negócio vai em **função pura** em `app/services/`, com teste unitário em
  `tests/unit/`. Controllers só carregam dados, chamam a regra e persistem.
- Toda consulta é filtrada pelo **casal** do usuário logado. Um casal nunca vê nem altera dado de
  outro: cada rota nova tem teste funcional provando isso.
- Visual segue `docs/design.md` e reaproveita `inertia/components/`. Telas em português, código
  em inglês.
- Validação de entrada com VineJS. Mensagens de erro em português.
- Pacotes novos só se forem necessários; liste-os no relatório.
- Mexa só nos arquivos da sua tarefa. Se precisar mudar algo compartilhado
  (`start/routes.ts`, `app_shell.tsx`, `inertia/css/app.css`), faça mudanças pequenas e
  localizadas, para o merge ser simples.
- Atualize a spec do módulo em `docs/modulos/` se a implementação detalhou ou mudou algo.

## Pronto quando

Tudo isto passa e está no relatório final:

1. `npm test` (unitários e funcionais) passa com código de saída 0. Não use `node ace test`: no
   Windows ele às vezes sai com código 1 mesmo com tudo passando.
2. `npx tsc --noEmit -p .` e `npx tsc --noEmit -p inertia/tsconfig.json` sem erros.
3. `npx eslint app tests start` sem erros e `npx prettier --check "inertia/**/*.{ts,tsx}"` limpo.
4. `npx vite build` passa (apague `public/assets` depois).
5. Prints das telas novas ou alteradas em 390×844 (navegador do Orca, `viewport --mobile`).
6. Commit(s) na sua branch com mensagem clara em português, terminando com
   `Co-Authored-By: Claude <noreply@anthropic.com>`.

## Relatório final

Ao terminar, informe:

- o que foi feito, arquivo por arquivo em uma linha cada;
- a saída resumida das verificações acima;
- os caminhos dos prints;
- pacotes novos;
- suposições registradas como provisórias;
- o que ficou de fora e por quê.

Se alguma verificação falhar e você não conseguir resolver, a tarefa **falhou**: diga isso
claramente, com a saída do erro. Não declare sucesso parcial como sucesso.
