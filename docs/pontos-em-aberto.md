# Pontos em aberto

Os seis pontos originais foram decididos em 28/11/2026: ver D21 a D30 em
[decisoes.md](decisoes.md).

## Provisórios

Suposições feitas durante a implementação que ainda precisam do aval do casal. Quem implementa
registra aqui, no formato abaixo, em vez de mudar `decisoes.md`.

```
### Pnn. <assunto> (tarefa Tn)
- Situação: o que não estava definido
- Escolha provisória: o que foi feito e por quê
- Onde mudar: arquivo ou função
```

### P01. Reabrir mês com meses seguintes fechados (tarefa T6)
- Situação: D15 diz que o app avisa sobre os meses seguintes; D26 exige fechar em ordem.
- Escolha provisória: reabrir o mês M reabre também, em cascata, os meses seguintes fechados da
  mesma conta, depois de uma confirmação que lista quais são. Assim a cadeia de saldos iniciais
  nunca fica inconsistente.
- Onde mudar: serviço de reabertura do fechamento (T6).

### P02. Regras de senha e proteção do login (tarefa T1)
- Situação: D28 define login por e-mail e senha, sem detalhar a política.
- Escolha provisória: senha de 8 a 128 caracteres, sem exigir outros critérios nem campo de
  confirmação (mais simples no celular). Sem recuperação de senha e sem limite de tentativas de
  login na primeira versão.
- Onde mudar: `app/validators/auth.ts` (política); recuperação e limite de tentativas ficam para
  uma tarefa futura.

### P03. Duração da sessão (tarefa T1)
- Situação: não está definido por quanto tempo o login vale.
- Escolha provisória: a sessão (cookie) expira após 2 horas sem uso, como veio no esqueleto. Para
  um app de uso esporádico isso pode pedir login com frequência demais.
- Onde mudar: `age` em `config/session.ts`.

### P04. Nome obrigatório no cadastro (tarefa T1)
- Situação: a coluna `full_name` aceita nulo, mas o avatar mostra iniciais.
- Escolha provisória: o cadastro exige o nome (2 a 80 caracteres); sem nome, o avatar usa a
  primeira letra do e-mail.
- Onde mudar: `signupValidator` em `app/validators/auth.ts` e `app/utils/initials.ts`.

### P05. Arredondamento do progresso dos cômodos (tarefa T5)
- Situação: D19 define progresso como % de itens comprados, mas não diz como arredondar.
- Escolha provisória: arredonda para o inteiro mais próximo, e só mostra 100% quando todos os itens
  estão comprados (199 de 200 aparece como 99%). Cômodo sem itens mostra 0%. O progresso geral soma
  os itens de todos os cômodos, sem tirar média das porcentagens.
- Onde mudar: `progressOf` em `app/services/room_progress.ts`.

### P06. Valor pago ao comprar um item (tarefa T5)
- Situação: a spec diz que, ao escolher um orçamento, "o valor pago passa a ser o dele".
- Escolha provisória: o valor do item (`amount_cents`) não é sobrescrito; o valor pago é calculado:
  o do orçamento escolhido, ou, sem orçamento escolhido, o valor do próprio item. Se o orçamento
  escolhido for excluído depois, o item continua comprado, sem escolha, e volta a valer o valor do
  item. "Desfazer compra" limpa a data e a escolha. Nenhum desses valores entra em contas ou meta.
- Onde mudar: `paidAmount` em `app/services/room_progress.ts` e `RoomItemsController.purchase`.

### P07. Regras das fotos e dos valores dos cômodos (tarefa T5)
- Situação: D29 fixa limites, mas não detalha formato de saída, link e valor mínimo.
- Escolha provisória: a foto é validada pelo conteúdo (não pela extensão), tem a orientação EXIF
  corrigida e é regravada no mesmo formato (JPG, PNG ou WebP), sem ampliar fotos pequenas. Links
  só aceitam `http://` e `https://`. Valores de item e de orçamento precisam ser maiores que zero e
  menores que R$ 100 milhões. O menor orçamento só é destacado quando há 2 ou mais; empate destaca
  todos os empatados.
- Onde mudar: `app/services/photo_storage.ts` (as regras valem para qualquer disco: a validação,
  o EXIF e os 1600 px acontecem antes de gravar), `app/validators/room.ts` e `lowestQuoteIds` em
  `app/services/room_progress.ts`.

### P08. Onde ficam as fotos e o backup (tarefa T5)
- Situação: D03 não dizia pasta nem política de backup; depois, o disco do Render grátis mostrou-se
  descartável (revisado em 2026-12-03).
- Escolha provisória: o armazenamento é trocável (`@adonisjs/drive`, variável `DRIVE_DISK`). Em dev
  e nos testes, `storage/uploads/` na raiz (no `.gitignore`; `storage/uploads-test/` nos testes),
  com nome aleatório (UUID) por arquivo; o backup local é copiar `storage/` junto com
  `tmp/db.sqlite3`. Em produção, bucket privado no Supabase Storage (`s3`), com o mesmo nome UUID.
  O plano grátis do Supabase não dá backup baixável: `pg_dump` da connection string, `aws s3 sync`
  do bucket e a exportação do app, de vez em quando. Receitas em
  [deploy-render.md](deploy-render.md).
- Onde mudar: `config/drive.ts` e `app/services/photo_storage.ts`.

### P09. Saldo negativo é conferido no saldo total, não dia a dia (tarefa T3)
- Situação: D23 proíbe deixar o saldo negativo, sem dizer se vale a cada data ou só para o saldo
  da conta.
- Escolha provisória: vale o saldo total da conta (saldo inicial + todos os lançamentos). Um saque
  datado antes de um aporte é aceito se o saldo final não ficar negativo.
- Onde mudar: `checkEntryOperation` em `app/services/entry_rules.ts` (usa `balanceAfter`).

### P10. Data futura em lançamento (tarefa T3)
- Situação: a spec exige data a partir do mês de início da conta, mas nada diz sobre datas
  futuras.
- Escolha provisória: datas futuras são aceitas (o lançamento aparece no mês dessa data).
- Onde mudar: `checkEntryOperation` em `app/services/entry_rules.ts` e `app/validators/entry.ts`.

### P11. Conta arquivada é somente leitura; lançamento não muda de conta (tarefa T3)
- Situação: D25 diz que a conta arquivada não recebe lançamentos, mas não fala de editar a conta
  nem de editar ou excluir lançamentos antigos dela; também não fala de mover um lançamento de
  conta.
- Escolha provisória: conta arquivada não pode ser editada nem ter lançamento criado, editado ou
  excluído até ser desarquivada. Editar um lançamento não troca a conta dele.
- Onde mudar: `checkEntryOperation` (`app/services/entry_rules.ts`), `checkAccountUpdate`
  (`app/services/account_rules.ts`) e `updateEntryValidator` (`app/validators/entry.ts`).

### P12. O que conta como "mês fechado" (tarefa T3)
- Situação: `monthly_closures` guarda `reopened_at`, mas a T6 ainda não definiu se a reabertura
  apaga a linha ou só preenche essa coluna.
- Escolha provisória: o mês está fechado quando existe fechamento da conta e do mês com
  `reopened_at` vazio. A T6 precisa limpar `reopened_at` ao fechar de novo um mês reaberto.
- Onde mudar: `closedMonthsByAccount` em `app/utils/account_queries.ts`.

### P13. Quando o convite é gerado (tarefa T2)
- Situação: D08 não diz se o convite nasce ao abrir a tela ou por um botão. O banco só guarda o
  hash, então um convite antigo não pode ser reexibido.
- Escolha provisória: abrir `/convite` (GET) já gera um convite novo e expira o anterior; "Gerar
  outro" recarrega a rota. Só um convite vale por vez por casal.
- Onde mudar: `InvitesController.index` (`app/controllers/invites_controller.ts`); para separar em
  um botão, trocar por um `POST` e uma tela inicial sem QR.

### P14. Convite para quem já está logado e nome exibido (tarefa T2)
- Situação: a spec não diz o que fazer se uma pessoa já logada abre um convite, nem qual nome
  aparece em "convidado(a) para o casal de ...".
- Escolha provisória: quem já está logado só vê que precisa sair antes (nesta versão, só conta nova
  entra por convite). O nome exibido é o nome de quem gerou o convite, sem e-mail; sem nome, "seu
  par". Convite recusado volta à própria tela do convite com a mensagem do motivo.
- Onde mudar: `InvitesController.show` e `inertia/pages/convite_entrada.tsx`.

### P15. Título da meta (tarefa T4)
- Situação: a tarefa pede um "título" na tela de meta, mas a tabela `goals` não tem coluna de título.
- Escolha provisória: sem coluna nova. O nome é fixo, "Meta do apartamento", na tela `/meta`, no
  painel e para leitores de tela. O casal não edita o nome.
- Onde mudar: `GOAL_TITLE` em `inertia/components/goal_summary.tsx`; para um título editável,
  criar a coluna `title` em `goals` (migration nova).

### P16. Limites ao salvar a meta (tarefa T4)
- Situação: a spec não diz o que aceitar como valor da meta, valor mensal e mês-alvo.
- Escolha provisória: meta e valor mensal precisam ser maiores que zero e menores que R$ 100
  milhões. O mês-alvo vai de 2000-01 a 2100-12. Mês-alvo no passado é aceito (a tela avisa que a
  data venceu, como diz a spec). Trocar de modo descarta o campo do outro modo.
- Onde mudar: `app/validators/goal.ts` (`MAX_GOAL_CENTS`, `goalMonthRule`) e `GoalsController.save`.

### P17. Contagem de meses e percentual da meta (tarefa T4)
- Situação: D16 diz que meses restantes contam o mês atual até o mês-alvo, mas não diz como prever o
  mês de conclusão no modo por valor mensal nem como arredondar o percentual.
- Escolha provisória: no modo por valor mensal o mês atual também conta: com N meses necessários, o
  mês previsto é o mês atual + (N − 1) (1 mês necessário prevê o próprio mês atual). O percentual é
  arredondado para baixo e só mostra 100% quando a meta é atingida (como em P05). Meta atingida
  mostra "Meta atingida!" e não calcula valor por mês. Data vencida com meta atingida não avisa.
- Onde mudar: `projectGoal` em `app/services/goal_projection.ts`.

### P18. Salvar a meta e remover a meta (tarefa T4)
- Situação: a spec não diz para onde ir depois de salvar nem se a meta pode ser apagada.
- Escolha provisória: depois de salvar, volta ao painel (onde o resultado aparece). Não há botão
  para excluir a meta na primeira versão; só editar e trocar de modo.
- Onde mudar: `GoalsController.save` (`app/controllers/goals_controller.ts`) e `inertia/pages/meta.tsx`.

### P19. "Já investido" inclui lançamentos de data futura (tarefa T4)
- Situação: D22 define "já investido" como a soma dos saldos das contas ativas; P10 aceita
  lançamentos com data futura.
- Escolha provisória: o saldo (e portanto o "já investido") conta todos os lançamentos da conta,
  inclusive os datados no futuro, igual ao saldo mostrado em Contas.
- Onde mudar: `investedCents` em `app/utils/goal_queries.ts` (e `balancesByAccount`).

### P20. Conta arquivada não fecha nem reabre meses (tarefa T6)
- Situação: D25 diz que a conta arquivada não tem pendência de fechamento, mas não fala de reabrir
  meses dela.
- Escolha provisória: conta arquivada é somente leitura também aqui (como em P11): não fecha mês
  e não reabre mês, nem por link direto. Desarquivar libera.
- Onde mudar: `checkCloseMonth` (`app/services/closure_flow.ts`) e `ClosuresController.reopen`.

### P21. O que é "mês pendente" (tarefa T6)
- Situação: a spec manda listar as contas "com mês pendente", sem dizer a partir de quando um mês
  é pendência.
- Escolha provisória: pendente é o próximo mês a fechar, desde que já possa fechar (terminou, ou é
  o último dia dele). Só um mês por conta aparece: fechados em ordem, o seguinte surge em
  seguida. Meses futuros e o mês em andamento não contam; por isso o botão diz "Tudo fechado"
  durante o mês.
- Onde mudar: `pendingMonth` em `app/services/closure_flow.ts`.

### P22. Reabertura sobre a mesma linha e histórico de reaberturas (tarefa T6)
- Situação: a tabela tem uma linha por conta e mês; a spec deixou para a T6 decidir como registrar
  reabertura e novo fechamento.
- Escolha provisória: reabrir preenche `reopened_at`/`reopened_by`; fechar de novo sobrescreve
  totais, `closed_at` e `closed_by` e limpa a reabertura (P12). Só a reabertura mais recente é
  visível, e só enquanto o mês está reaberto: reaberturas anteriores não ficam guardadas.
- Onde mudar: `ClosuresController.store` e `reopen` (`app/controllers/closures_controller.ts`);
  guardar histórico exigiria uma tabela de eventos.

### P23. Saldo informado no fechamento (tarefa T6)
- Situação: a spec não diz quais valores o campo "saldo no banco" aceita.
- Escolha provisória: obrigatório, no formato brasileiro (`1.234,56`) e não negativo (D23 não
  admite conta negativa). Vale a hora do servidor para o "hoje" de todas as regras (o mesmo fuso
  do restante do app).
- Onde mudar: `closeMonthValidator` (`app/validators/closure.ts`) e `today()` em
  `closures_controller.ts`.

### P24. Saldo do banco passa a ser o ponto de partida do mês seguinte (tarefa T6)
- Situação: com diferença de até R$ 0,05 o mês fecha, e o saldo do app (soma dos lançamentos) pode
  ficar até 5 centavos diferente do saldo informado.
- Escolha provisória: o saldo informado no fechamento vira o saldo inicial do mês seguinte (como
  diz a spec); a diferença gravada fica no fechamento. O saldo exibido da conta continua sendo a
  soma dos lançamentos (D09), então pode destoar do banco por até R$ 0,05 por mês fechado.
- Onde mudar: `openingBalanceFor` em `app/services/closure_flow.ts`.

### P25. Até quando vai o histórico da Evolução (tarefa T7)
- Situação: P10 aceita lançamentos com data futura; D22 não diz se eles entram no histórico.
- Escolha provisória: o gráfico vai até o mês atual e ignora lançamentos de meses futuros. Por isso
  o último mês pode ficar abaixo do "total guardado" do painel (que, como em P19, inclui os
  lançamentos futuros) enquanto existirem lançamentos assim.
- Onde mudar: `buildEvolution` em `app/services/evolution.ts` (parâmetro `currentMonth`).

### P26. Quais contas entram na Evolução (tarefa T7)
- Situação: a spec não diz se contas arquivadas entram no histórico.
- Escolha provisória: só as contas ativas, como no total guardado (D22, D25). Arquivar uma conta
  (saldo zero) remove o saldo inicial e os lançamentos dela dos meses passados do gráfico.
- Onde mudar: `EvolutionController.index` e `evolutionOf` em `app/utils/dashboard_queries.ts`.

### P27. Quando um mês aparece como "Conferido" (tarefa T7)
- Situação: a tarefa pede marcar meses com "todas as contas fechadas", sem tratar contas que ainda
  não existiam naquele mês.
- Escolha provisória: conta só conta a partir do seu mês de início; mês com fechamento reaberto não
  é conferido; mês sem nenhuma conta acompanhada nunca é conferido. O mês em andamento nunca é
  conferido, pois ainda não pode ser fechado (P21).
- Onde mudar: campo `reconciled` em `buildEvolution`.

### P28. Lançamento anterior ao mês de início da conta (tarefa T7)
- Situação: D21 diz que não há lançamentos antes do mês de início; o banco não impede.
- Escolha provisória: se existir, o lançamento é somado ao primeiro mês da conta no histórico, para
  o total bater com o saldo exibido em Contas.
- Onde mudar: `buildEvolution` (`app/services/evolution.ts`).

### P29. Cômodos no painel e estados vazios (tarefa T7)
- Situação: a spec diz "próximos itens de prioridade alta", sem definir a ordem, e não descreve os
  estados vazios.
- Escolha provisória: itens de prioridade alta não comprados, na ordem dos cômodos e, dentro do
  cômodo, na ordem de criação; no máximo 3. A lista de lançamentos da Evolução mostra 50 por vez. O
  menu "…" da Evolução ficou só com o item "Exportar planilha" da T8.
- Onde mudar: `pendingHighPriorityItems` em `app/services/room_highlights.ts` e `PAGE_SIZE` em
  `inertia/pages/evolucao.tsx`.

### P30. Fechamentos reabertos ficam fora da exportação (tarefa T8)
- Situação: D20 não diz se a aba Fechamentos leva meses que foram reabertos.
- Escolha provisória: só entram fechamentos em vigor (`reopened_at` vazio, como em P12). Um mês
  reaberto não está fechado e seus totais gravados ficam desatualizados até fechar de novo (P22).
- Onde mudar: consulta de `MonthlyClosure` em `app/controllers/exports_controller.ts`.

### P31. Valor do lançamento e do item na planilha (tarefa T8)
- Situação: a spec manda a coluna "valor" nas abas Lançamentos e Cômodos, sem dizer o sinal do
  saque nem se o valor do item é o cadastrado ou o pago.
- Escolha provisória: Lançamentos leva o valor positivo, igual ao app, e a coluna Tipo diz se é
  aporte, rendimento ou saque (somar por tipo com SOMASE). Cômodos leva o valor cadastrado do item
  (`amount_cents`), vazio quando não há; os orçamentos têm aba própria.
- Onde mudar: `entriesSheet` e `roomsSheet` em `app/services/export_rows.ts`.

### P32. Contas arquivadas e "já investido" na exportação (tarefa T8)
- Situação: a spec não diz se contas arquivadas saem no arquivo.
- Escolha provisória: saem na aba Contas, com "Arquivada = Sim" (a exportação é um backup e o
  histórico fica, D25). Seus lançamentos e fechamentos também saem. "Já investido" na aba Meta
  segue D22: só contas ativas.
- Onde mudar: `accountsSheet` e `investedCents` em `app/services/export_rows.ts`.

### P33. Colunas de data, hora e meta sem cadastro (tarefa T8)
- Situação: a spec manda datas como data da planilha, mas não cobre mês nem hora, nem a Meta sem
  cadastro.
- Escolha provisória: o mês (Fechamentos, data-alvo da Meta) vira o dia 1 com formato `mm/aaaa`;
  "Fechado em" vira data e hora (`dd/mm/aaaa hh:mm`) no horário do servidor, sem fuso. Sem meta
  cadastrada, a aba Meta sai só com o cabeçalho. "Falta" nunca é negativo.
- Onde mudar: `toSheetDate`, `toSheetDateTime` e `goalSheet` em `app/services/export_rows.ts`.

### P35. O que o cache offline guarda e quando limpa (tarefa T9)
- Situação: D27 pede consulta offline, mas não diz quais telas entram no cache nem quando esvaziá-lo.
- Escolha provisória: entram só as telas do app já visitadas (HTML e JSON do Inertia) e as fotos que
  o servidor entregou ao usuário logado. Ficam de fora a exportação, as telas de visitante e o convite
  (o QR do convite pode ser revogado). O cache de páginas é apagado ao sair, ao entrar e ao criar
  conta, para o dado de um casal nunca aparecer para outro usuário do mesmo aparelho. Sessão expirada
  não é guardada, mas também não apaga o cache.
- Onde mudar: `NEVER_CACHE_PREFIXES` e `SESSION_CHANGE_PATHS` em `public/sw.js`.

### P36. Data mostrada na faixa offline (tarefa T9)
- Situação: a spec manda mostrar a data da última atualização, sem dizer qual.
- Escolha provisória: a data e hora em que aquela tela foi baixada pela última vez, no relógio do
  aparelho. Uma tela aberta sem rede que já estava na memória mostra a hora em que foi carregada.
- Onde mudar: `markSnapshot` em `public/sw.js` e `offline_banner.tsx`.

### P37. Como o bloqueio de edição offline funciona (tarefa T9)
- Situação: D27 manda desabilitar lançar, fechar e editar offline, sem listar os controles.
- Escolha provisória: botões de ação e links para telas de edição levam `data-needs-online` (apagados
  e inertes offline); botões de envio de formulário são apagados por CSS; e o Inertia cancela
  qualquer envio não-GET offline, mesmo em controle que alguém esqueça de marcar. Telas de formulário
  (`/contas/nova`, `/meta` etc.) só abrem offline se já tiverem sido visitadas.
- Onde mudar: `inertia/components/offline_banner.tsx` e a regra `[data-needs-online]` em
  `inertia/css/app.css`.

### P38. Service worker escrito à mão, sem vite-plugin-pwa (tarefa T9)
- Situação: a tarefa aceita as duas opções; o plugin geraria pré-cache, mas não cobre as regras de
  HTML e JSON do Inertia separados nem a limpeza ao sair.
- Escolha provisória: `public/sw.js` à mão (nenhum pacote novo). O código das telas entra no cache
  no primeiro uso e uma busca em segundo plano baixa o das demais telas depois do primeiro acesso.
  Ao mudar o service worker, suba `VERSION` para descartar os caches antigos.
- Onde mudar: `public/sw.js`, `registerServiceWorker` em `inertia/lib/offline.ts`.

### P39. O service worker só existe em build de produção (tarefa T9)
- Situação: o `.env.example` traz `NODE_ENV=development`, e o Vite lê esse valor: `npx vite build`
  com ele gera um build em modo de desenvolvimento, sem o registro do service worker.
- Escolha provisória: registrar só quando `import.meta.env.PROD` (no `vite dev` um cache atrapalharia).
  Para testar ou publicar, gere o build com `NODE_ENV=production npx vite build` e suba o servidor com
  `NODE_ENV=production`.
- Onde mudar: `registerServiceWorker` em `inertia/lib/offline.ts`.
