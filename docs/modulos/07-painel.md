# 7. Painel

## Objetivo

Tela inicial: em poucos segundos, o casal vê quanto tem, quanto falta e o que precisa fazer.

## Conteúdo

- **Total guardado:** soma dos saldos das contas ativas (D22)
- **Meta:** barra de progresso e quanto falta (o valor por mês ou o mês previsto ficam em `/meta`)
- **Contas:** saldo de cada uma e se o mês anterior está fechado
- **Pendências:** contas com mês anterior aberto ("fechar fevereiro do PicPay")
- **Evolução:** gráfico do total guardado mês a mês, calculado dos lançamentos
- **Cômodos:** progresso geral e os próximos itens de prioridade alta, só depois do primeiro
  item comprado

## Como é calculado (T7)

- **Painel.** O total é a soma dos saldos das contas ativas, o mesmo número do "já investido" da
  meta. **Pendências** lista uma linha por conta com mês a fechar (`pendingClosuresOf`), cada uma
  levando à tela de fechamento. **Cômodos** mostra o progresso geral e até 3 itens de prioridade
  alta ainda não comprados, na ordem dos cômodos (`room_highlights.ts`). O bloco só aparece quando
  o casal já comprou ao menos um item; sem contas, o painel convida a criar a primeira.
- **Avatares.** O primeiro (você) abre `/perfil`; o segundo mostra as iniciais do par e abre o
  perfil dele, na mesma tela. Sem par, vira o atalho para convidar (também em `/perfil`).
- **Evolução** (`app/services/evolution.ts`, função pura). Uma linha por mês, do menor mês de
  início entre as contas ativas até o mês atual: total no fim do mês = saldos iniciais das contas já
  acompanhadas + aportes + rendimentos − saques até o mês. O mês aparece como **Conferido** na
  etiqueta do gráfico quando todas as contas acompanhadas nele estão fechadas (reabertos não contam).
- Aportes e rendimentos do período, a busca e o filtro por tipo usam os lançamentos reais das contas
  ativas; a lista mostra 50 por vez ("Mostrar mais").
- **Estados vazios:** casal sem contas (painel e evolução convidam a criar a primeira), conta sem
  lançamentos ("Nenhum lançamento ainda") e evolução com menos de 2 meses (aviso no lugar do gráfico).

## Offline

O painel é a principal tela de consulta offline do PWA (D01, D27): mostra os últimos dados
carregados, com a data da última atualização visível. Contas, Evolução e Cômodos, e as telas de
detalhe já visitadas, funcionam do mesmo jeito.

- **Instalável:** `public/manifest.webmanifest` (Nosso Lar, `standalone`, `#0b0b0f`, pt-BR) e ícones
  em `public/icons/` (192, 512 e maskable), gerados por `node resources/pwa/gerar-icones.mjs`.
- **Service worker** (`public/sw.js`, escrito à mão, registrado em `inertia/lib/offline.ts` só em
  build de produção):
  - arquivos estáticos (`/assets`, `/icons`, manifesto): cache primeiro;
  - páginas: rede primeiro, cache se estiver offline ou o servidor não responder. O HTML e o JSON do
    Inertia (`X-Inertia`) ficam em caches separados (`nl-pages-html-v1`, `nl-pages-data-v1`);
  - nunca vão ao cache: POST/PUT/PATCH/DELETE, `/exportar`, `/sair`, telas de visitante
    (`/entrar`, `/cadastro`, `/boas-vindas`), `/convite`, recargas parciais do Inertia e respostas
    que não sejam 200 ou que tenham sido redirecionadas (sessão expirada);
  - fotos (`/fotos/:id`) só entram no cache quando o servidor as entregou ao usuário logado (a rota
    já confere o casal) e saem junto com as páginas;
  - ao sair, entrar ou criar conta (POST `/sair`, `/entrar`, `/cadastro`), os caches de páginas são
    apagados; o botão "Sair" também os apaga no aparelho, antes do pedido;
  - página nunca aberta e sem rede: o HTML mostra "Sem conexão"; no Inertia, a resposta 409 +
    `X-Inertia-Location` leva à mesma tela.
- **Faixa "Offline · dados de dd/mm/aaaa hh:mm"** (`offline_banner.tsx`, dentro do `AppShell`):
  aparece quando a página veio do cache (o service worker grava `offlineSnapshot` nas props) ou o
  aparelho está sem rede. Volta ao dado fresco sozinha: ao receber o evento `online` e, com o
  servidor fora do ar, a cada 20 s.
- **Lançar, fechar e editar ficam bloqueados offline (D27):** os controles marcados com
  `data-needs-online` e os botões de envio de formulário ficam apagados e com `aria-disabled`; além
  disso, qualquer envio do Inertia que não seja GET é cancelado enquanto offline. Telas novas que
  gravem algo devem marcar seus botões de ação com `data-needs-online`.

## Decisões aplicadas

- "Total guardado" é a soma dos saldos das contas ativas (D22).
