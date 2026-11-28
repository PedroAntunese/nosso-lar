# 7. Painel

## Objetivo

Tela inicial: em poucos segundos, o casal vê quanto tem, quanto falta e o que precisa fazer.

## Conteúdo

- **Total guardado:** soma dos saldos das contas ativas (D22)
- **Meta:** barra de progresso, quanto falta e o valor por mês ou o mês previsto (módulo 5)
- **Contas:** saldo de cada uma e se o mês anterior está fechado
- **Pendências:** contas com mês anterior aberto ("fechar fevereiro do PicPay")
- **Evolução:** gráfico do total guardado mês a mês, calculado dos lançamentos
- **Cômodos:** progresso geral e os próximos itens de prioridade alta

## Como é calculado (T7)

- **Painel.** O total é a soma dos saldos das contas ativas, o mesmo número do "já investido" da
  meta. **Pendências** lista uma linha por conta com mês a fechar (`pendingClosuresOf`), cada uma
  levando à tela de fechamento. **Cômodos** mostra o progresso geral e até 3 itens de prioridade
  alta ainda não comprados, na ordem dos cômodos (`room_highlights.ts`). Sem cômodos, convida a
  criar; sem contas, o painel convida a criar a primeira.
- **Evolução** (`app/services/evolution.ts`, função pura). Uma linha por mês, do menor mês de
  início entre as contas ativas até o mês atual: total no fim do mês = saldos iniciais das contas já
  acompanhadas + aportes + rendimentos − saques até o mês. O mês aparece como **Conferido** na
  etiqueta do gráfico quando todas as contas acompanhadas nele estão fechadas (reabertos não contam).
- Aportes e rendimentos do período, a busca e o filtro por tipo usam os lançamentos reais das contas
  ativas; a lista mostra 50 por vez ("Mostrar mais").
- **Estados vazios:** casal sem contas (painel e evolução convidam a criar a primeira), conta sem
  lançamentos ("Nenhum lançamento ainda") e evolução com menos de 2 meses (aviso no lugar do gráfico).

## Offline

O painel é a principal tela de consulta offline do PWA: mostra os últimos dados carregados, com a
data da última atualização visível.

## Decisões aplicadas

- "Total guardado" é a soma dos saldos das contas ativas (D22).
