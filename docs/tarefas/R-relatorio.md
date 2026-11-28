# R. Revisão final: relatório

Revisão de `feat/mvp` (`66e2b57`) contra `main` (`a99b821`): 255 arquivos, cerca de 33 mil linhas.
Conforme a spec, **nada foi corrigido**: este arquivo só relata. As linhas citadas são as de
`66e2b57`.

Os achados B1 e B2 foram reproduzidos com um teste funcional descartável (apagado depois, fora do
commit). Os outros saem da leitura do código.

## 1. Verificações de "Pronto quando"

| Verificação | Resultado |
| --- | --- |
| `npm test` | 1ª execução: **403 testes, 1 falha** (`Login e logout / entra com e-mail e senha corretos`, `AggregateError` em `internalConnectMultiple`, ou seja, erro de conexão do cliente HTTP, não de asserção). 2ª execução: **403 passaram, código 0**. Ver R7. |
| `npx tsc --noEmit -p .` | sem erros |
| `npx tsc --noEmit -p inertia/tsconfig.json` | sem erros |
| `npx eslint app tests start` | sem erros |
| `npx prettier --check "inertia/**/*.{ts,tsx}"` | limpo |
| `npx vite build` | passa (só o aviso de chunk grande); `public/assets` apagado depois |
| Prints | não se aplica: a revisão não muda telas |

## 2. Achados, em ordem de gravidade

### Bugs

**B1. D23 quebra com operações simultâneas: dois saques podem deixar a conta negativa.**
`app/controllers/entries_controller.ts:30` (`isAllowed`) e `:68`–`:70` (`store`); o mesmo vale para
`update` (`:92`) e `destroy` (`:111`).
- Problema: a regra lê os lançamentos, decide e grava em passos separados, sem transação. Duas
  requisições ao mesmo tempo leem o mesmo saldo e as duas passam.
- Cenário (reproduzido): conta com R$ 1.000,00, três `POST /lancamentos` simultâneos de saque de
  R$ 600,00. Os três são gravados e o saldo fica em **−R$ 800,00**. Na prática basta as duas pessoas
  do casal lançarem um saque ao mesmo tempo, ou um toque duplo com rede lenta.
- Correção: fazer leitura, regra e escrita dentro de `db.transaction`, com as consultas de
  `isAllowed` usando o `trx`. Com SQLite e pool de 1 conexão (padrão do knex), a transação serializa
  as requisições. O mesmo padrão resolve R1.

**B2. Um saque maior que o saldo passa se houver um aporte com data futura, e a conta para de fechar.**
`app/services/entry_rules.ts:82` (`balanceAfter` sobre todos os lançamentos) e
`app/validators/entry.ts:14` (data sem limite superior). É a combinação de P09 com P10.
- Problema: o D23 é conferido no saldo total, que inclui lançamentos futuros. Um saque hoje é
  aceito quando um aporte futuro o "cobre".
- Cenário (reproduzido): conta nova (início 2026-01, saldo 0). Aporte de R$ 1.000,00 em
  10/06/2027 e saque de R$ 1.000,00 em 10/01/2026: os dois são aceitos. Ao fechar 01/2026, o saldo
  esperado é −R$ 1.000,00, mas o saldo no banco não pode ser negativo (P23). O fechamento é recusado
  ("diferença de R$ 1.000,00") e, por D26, nenhum mês seguinte fecha até alguém achar e apagar o
  lançamento. A Evolução também mostra total negativo em jan/2026.
- Correção: conferir o D23 em ordem de data (o saldo não pode ficar negativo em nenhum dia, ou ao
  menos em nenhum fim de mês), ou recusar datas depois de hoje (ver P10). A segunda é a mais simples
  e também resolve a diferença entre P19 e P25.

**B3. O service worker não limpa o cache de páginas quando alguém entra pelo convite.**
`public/sw.js:36` (`SESSION_CHANGE_PATHS = ['/sair', '/entrar', '/cadastro']`).
- Problema: o `POST /convite/:token` cria a conta e faz login (`invites_controller.ts:171`), mas não
  está na lista. P35 promete limpar o cache "ao entrar".
- Cenário: no aparelho em que A usava o app, a sessão de A expira (P35: expirar não limpa o cache).
  B abre um convite do próprio casal nesse aparelho e entra. As telas de A continuam no cache.
  Offline, B abre `/meta`, `/comodos` ou `/evolucao` (que B ainda não abriu online) e vê os dados do
  casal de A.
- Correção: limpar também em `POST` para caminhos que começam com `/convite/`, e chamar
  `clearOfflinePages()` no envio da tela de convite.

### Riscos

**R1. Outras corridas do mesmo tipo de B1 (verificar e gravar sem transação).**
- D14: `closures_controller.ts:140`–`:193` (fechar) contra `entries_controller.ts:68`–`:70` (lançar).
  Um lançamento no mês pode ser gravado logo depois de o fechamento ler os lançamentos. O mês fica
  "fechado" com totais que não batem e com um lançamento que já não pode ser editado. No teste a
  ordem favorável ganhou, então isto não foi reproduzido.
- D25: `accounts_controller.ts:186`–`:194`. Arquivar enquanto entra um aporte deixa uma conta
  arquivada com saldo diferente de zero, e ela some do total guardado.
- D29: `room_photos_controller.ts:36`–`:66`. Três envios simultâneos num item com 2 fotos gravam
  as três (5 fotos).
- Toque duplo em "Fechar mês" ou "Salvar meta": a segunda gravação bate no índice único
  (`monthly_closures(account_id, month)`, `goals.couple_id`, em `goals_controller.ts:36`) e pode
  dar erro 500 em vez de uma mensagem.
- Correção: o mesmo `db.transaction` de B1 em cada um, relendo o estado dentro da transação.

**R2. Todas as regras de "hoje" usam o fuso do servidor, e uma VM na nuvem costuma rodar em UTC.**
`closures_controller.ts:16`, `accounts_controller.ts:23`, `dashboard_controller.ts:39`,
`goal_queries.ts:10` e `room_items_controller.ts:110`.
- Cenário: servidor em UTC e casal em Brasília (UTC−3). Em 29/11 às 21h30 o servidor já está em
  30/11, o último dia do mês, e deixa fechar novembro um dia antes (P21). Em 30/11 às 21h30 o mês
  atual vira dezembro: muda a Evolução, a contagem de meses da meta (P17) e o mês de início padrão
  de uma conta nova.
- Correção: fixar `TZ=America/Sao_Paulo` no processo (ou `Settings.defaultZone` do Luxon na
  inicialização) e dizer isso no README de deploy.

**R3. Deploy sem HTTPS quebra login e PWA.**
`config/session.ts:28` (`secure: app.inProduction`), HSTS ligado em `config/shield.ts`, e o service
worker só registra em contexto seguro.
- Cenário: a VM do D05 servida por `http://IP:porta` com `NODE_ENV=production`. O navegador
  descarta o cookie de sessão marcado como `Secure`, o login "não pega" sem mostrar erro e o app não
  instala. Com P39, um `vite build` sem `NODE_ENV=production` também sai sem service worker.
- Correção: exigir HTTPS no deploy (proxy com certificado), definir `APP_URL` (o QR do convite
  depende dela, `invites_controller.ts:89`) e pôr os dois no checklist do README.

**R4. Foto pequena no disco pode estourar a memória ao ser descompactada.**
`app/services/photo_storage.ts:60` e `:72`.
- Problema: o limite de 5 MB vale para o arquivo, não para os pixels. O `sharp` aceita por padrão
  até cerca de 268 megapixels.
- Cenário: um PNG de 16.000×16.000 de cor lisa tem poucos KB, mas ocupa cerca de 1 GB ao ser
  descompactado. Numa VM gratuita pequena isso derruba o processo.
- Correção: `sharp(input, { limitInputPixels: 40_000_000 })` (cerca de 40 MP, sobra para foto de
  celular) e responder com a mensagem de foto inválida.

**R5. As fotos ficam 24 h no cache HTTP do navegador, fora do controle do login.**
`app/controllers/room_photos_controller.ts:85` (`Cache-Control: private, max-age=86400`).
- Cenário: A sai do app e B entra no mesmo navegador. Por 24 h, `GET /fotos/:id` de uma foto que A
  viu volta do cache do navegador sem passar pela checagem de casal. Os ids são sequenciais, e o
  `fetch` do service worker também usa esse cache. Isso dribla a limpeza de P35.
- Correção: `Cache-Control: private, no-cache`. O ETag já é gerado, então o custo é só uma
  revalidação 304 que passa pela checagem de casal.

**R6. Login sem limite de tentativas num servidor público (P02).**
`app/controllers/sessions_controller.ts:12`.
- Cenário: tentativa de senhas à vontade contra `demo@nossolar.app` ou contra o e-mail do casal. A
  senha mínima é de 8 caracteres, sem outros critérios.
- Correção: `@adonisjs/limiter` no `POST /entrar` (ex.: 5 por minuto por IP e por e-mail).

**R7. Teste instável.**
- Na 1ª execução de `npm test`, `entra com e-mail e senha corretos` falhou com erro de conexão
  (`AggregateError`, `internalConnectMultiple`). A 2ª passou inteira. A causa não foi investigada.
  O `.env.test` usa `HOST=localhost`, e no Windows o `localhost` pode resolver primeiro para `::1`.
  Um coordenador que rode a suíte uma vez só pode ver falha.
- Correção sugerida: testar `HOST=127.0.0.1` no `.env.test` e repetir a suíte algumas vezes.

**R8. `GET /convite` gera um convite e invalida o anterior (P13).**
`app/controllers/invites_controller.ts:53`.
- Cenário: o navegador reabre a aba, um link ou um prefetch abre `/convite` de novo, e o QR que a
  outra pessoa estava escaneando expira na hora. Um site de terceiros também pode causar isso com
  uma navegação (o cookie é `SameSite=Lax`). O token não vaza; o problema é só invalidar o QR.
- Correção: gerar o convite por `POST` (como o próprio P13 prevê).

### Melhorias

- **M1. Somas de dinheiro fora de `money.ts`.** `app/services/evolution.ts:97`, `:107` e `:110` e
  `app/services/closure_reconciliation.ts:62` somam centavos com `+`. São inteiros, sem `float`, e
  a conferência valida o resultado com `assertCents`, mas a Evolução não valida os totais. Trocar
  por `sumCents` ou validar o resultado. Os outros pontos de divisão estão corretos:
  `goal_projection.ts:59` e `:78` dão resultado exato para inteiros seguros, e
  `export_rows.ts:143` (`toFixed`) só roda na saída da planilha, como diz o próprio código.
- **M2. Valores sem teto em lançamento, saldo inicial e saldo informado.** `app/validators/entry.ts:9`,
  `validators/account.ts` e `validators/closure.ts` só limitam ao inteiro seguro. Dois aportes de
  "90.000.000.000.000,00" em contas diferentes são aceitos, e depois `sumCents` lança exceção no
  painel e em Contas (erro 500 até alguém apagar o lançamento). Usar o mesmo teto de R$ 100 milhões
  dos cômodos e da meta.
- **M3. Duas migrations com o mesmo número.** `1795900000007_create_couple_invites_table.ts` e
  `1795900000007_create_rooms_table.ts`. Hoje funciona porque a ordem sai do nome, mas é frágil.
  Renumerar (só em banco novo) ou registrar o motivo.
- **M4. Não dá para sair do app offline.** `inertia/components/account_menu.tsx:82`: o "Sair" tem
  `data-needs-online`, então num aparelho sem rede não há como apagar os dados guardados. Deixar
  pelo menos a limpeza do cache local funcionar offline.
- **M5. O cache estático nunca descarta assets antigos.** `public/sw.js`: o `nl-static-v1` acumula
  todos os `/assets/*` com hash de todas as versões até alguém subir `VERSION`. Limpar no `activate`
  o que o build atual não usa, ou subir `VERSION` a cada deploy.
- **M6. Arredondamentos diferentes para percentuais parecidos.** Cômodos arredonda para o mais
  próximo com teto de 99 (`room_progress.ts:31`) e a meta arredonda para baixo
  (`goal_projection.ts:78`). Os dois "só mostram 100% quando completo", mas 1 de 300 itens mostra
  0% e 2 de 3 mostra 67%. Escolher uma regra só.
- **M7. Fechamentos reabertos ficam para trás ao mudar o mês de início.** Se todos os fechamentos
  foram reabertos, `checkAccountUpdate` libera mudar o início (`hasClosedMonth` só conta os que
  estão em vigor). As linhas reabertas anteriores ao novo início continuam no histórico da conta.
  O efeito é só visual, mas confunde.

## 3. Divergências entre a implementação e `docs/decisoes.md`

| Decisão | Situação |
| --- | --- |
| D15 (reabrir avisa quais meses seguintes ficam inconsistentes) | **Diverge, de propósito (P01).** Reabrir reabre os seguintes em cascata, depois de uma confirmação que os lista (`conta_detalhe.tsx:258`). É uma escolha melhor que a do texto, mas o casal precisa aprovar. |
| D23 (saque maior que o saldo é bloqueado; nenhuma operação deixa a conta negativa) | **Diverge** em dois casos: lançamentos simultâneos (B1) e saque coberto por aporte futuro (B2, via P09 e P10). |
| D25 (o histórico fica) | **Diverge em parte:** o histórico fica na tela da conta e na exportação, mas sai da Evolução (gráfico e lista, P26). Arquivar muda os totais dos meses passados. |
| D14 (mês fechado travado) | Aplicado no servidor (`entry_rules.ts`), mas a corrida com o fechamento existe (R1). |
| D29 (até 3 fotos por item) | Aplicado no servidor, mas a corrida existe (R1). Tipo pelo conteúdo: OK. Redimensionamento: OK. Falta limite de pixels (R4). |
| D03 (fotos por rota autenticada) | A rota confere o casal, mas o cache HTTP de 24 h a contorna no mesmo navegador (R5). |
| D05 (VM da Oracle para demonstração) | O código exige HTTPS em produção (R3), e o seeder de demonstração só roda em `development` e `test` (`demo_seeder.ts`). Um demo em produção precisa de outro caminho. |
| D01 e D27 (PWA, consulta offline) | Funcionam só com build de produção (P39). O bloqueio de edição offline fica no cliente, o que é suficiente porque o servidor só recebe com rede. |
| D06, D08, D09–D13, D16–D22, D24, D26, D28, D30 | Conferem. Dinheiro em inteiros, com `float` só na saída da planilha. Convite: hash SHA-256, 2 minutos, uso único por `UPDATE ... WHERE used_at IS NULL` dentro de transação. Tolerância ≤ 5 centavos. Meses fecham em ordem no servidor (`checkCloseMonth`). Conta arquivada fora do painel e das pendências. Excluir cômodo pede confirmação com a contagem e apaga itens, orçamentos e arquivos. |

**Isolamento entre casais:** não achei rota nem consulta sem filtro por casal. Toda busca por id
passa por `findAccountOrFail`, `findEntryOrFail`, `findRoom`, `findItem`, `findQuote` ou
`findPhoto`, que filtram pelo casal, ou parte de uma conta ou cômodo já filtrado. Também filtram por
casal a exportação, a Evolução, o painel e os dados compartilhados do Inertia. O vazamento possível
fica só no mesmo aparelho, pelos caches (B3, R5).

## 4. Provisórios de `docs/pontos-em-aberto.md`

| Pnn | Parece razoável? |
| --- | --- |
| P01 Reabertura em cascata | Sim. Mantém a cadeia de saldos consistente, mas diverge do texto de D15 (seção 3). |
| P02 Senha e login | Sim para a política de senha. A falta de limite de tentativas num servidor público é arriscada (R6). |
| P03 Sessão de 2 h | Provavelmente curta demais para um PWA de uso esporádico: pede login quase toda vez. Sugiro de 7 a 30 dias. |
| P04 Nome obrigatório | Sim. |
| P05 Progresso dos cômodos | Sim. Ver M6 sobre a diferença em relação à meta. |
| P06 Valor pago | Sim. |
| P07 Regras das fotos | Sim. Falta o limite de pixels (R4). |
| P08 Pasta das fotos e backup | Sim. Pôr o backup de `storage/` junto com `tmp/db.sqlite3` no README de deploy. |
| P09 D23 no saldo total | **Não.** Gera B2. Conferir em ordem de data, ou ao menos ignorar lançamentos futuros. |
| P10 Data futura aceita | **Não**, pelo efeito combinado com P09, P19 e P25. A opção conservadora é recusar datas depois de hoje. |
| P11 Conta arquivada somente leitura | Sim, e é conservador. |
| P12 O que é "mês fechado" | Sim, e a T6 limpa `reopened_at` ao fechar de novo, como pedido. |
| P13 Convite gerado no GET | Aceitável, mas com o efeito colateral de R8. Melhor por `POST`. |
| P14 Convite para quem já está logado | Sim. |
| P15 Título fixo da meta | Sim. |
| P16 Limites da meta | Sim. |
| P17 Contagem de meses e percentual | Sim. Depende do fuso (R2). |
| P18 Sem excluir a meta | Sim para a v1. |
| P19 "Já investido" com lançamentos futuros | Isolado, sim. Junto com P25, o painel e a Evolução mostram totais diferentes. Resolver junto com P10. |
| P20 Conta arquivada não fecha nem reabre | Sim. |
| P21 Mês pendente | Sim. Fechar no último dia pode exigir reabrir se o rendimento cair à noite, e isso depende do fuso (R2). |
| P22 Reabertura na mesma linha | Sim para a v1. Só se perde a auditoria das reaberturas antigas. |
| P23 Saldo informado | Sim quanto a não aceitar negativo. "Hora do servidor" é arriscado (R2). |
| P24 Saldo do banco vira o ponto de partida | Sim, e é coerente com D13. A diferença de até R$ 0,05 por mês entre o saldo do app e o do banco merece uma nota na tela. |
| P25 Evolução até o mês atual | Sim, se P10 mudar. Senão fica inconsistente com P19. |
| P26 Evolução só com contas ativas | **Questionável.** Arquivar (saldo zero) apaga o passado da conta no gráfico. Exemplo: R$ 10 mil numa conta de jan a jun, sacados em julho e aportados em outra conta. Depois de arquivar a primeira, jan a jun caem R$ 10 mil e julho mostra um salto. Incluir as arquivadas no histórico não muda o mês atual (o saldo delas é zero) e cumpre "o histórico fica" (D25). |
| P27 Mês "Conferido" | Sim. |
| P28 Lançamento antes do início | Sim (é só defensivo, a regra já impede). |
| P29 Cômodos no painel | Sim. |
| P30 Reabertos fora da exportação | Sim. |
| P31 Valores na planilha | Sim. |
| P32 Arquivadas na exportação | Sim. |
| P33 Datas na planilha | Sim. |
| P34 | Não existe. A T8 usou P30 a P33, e a numeração tem esse buraco. |
| P35 O que o cache offline guarda | Sim no geral. Falta limpar ao entrar pelo convite (B3) e há o cache HTTP das fotos (R5). |
| P36 Data da faixa offline | Sim. |
| P37 Bloqueio offline | Sim. O cancelamento global de não-GET no Inertia é uma boa rede de segurança. |
| P38 Service worker à mão | Sim. Exige disciplina com `VERSION` (M5). |
| P39 Service worker só em produção | Sim, mas é armadilha de deploy (R3). O README já explica o build de produção. |

## 5. O que ficou de fora

- Nada foi corrigido (regra da tarefa R).
- Não subi o servidor nem testei no navegador. A revisão é de código e testes, e só B1 e B2 foram
  reproduzidos com teste funcional. A corrida entre fechar e lançar (R1) não se reproduziu na
  tentativa feita.
- Revisei as telas React só onde elas tocam regras (dinheiro, offline, confirmações), sem auditar
  visual nem acessibilidade.
