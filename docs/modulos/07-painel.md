# 7. Painel

## Objetivo

Tela inicial: em poucos segundos, o casal vê quanto tem, quanto falta e o que precisa fazer.

## Conteúdo

- **Total guardado:** soma dos saldos das contas (definição de "já investido" em aberto, ponto 2)
- **Meta:** barra de progresso, quanto falta e o valor por mês ou o mês previsto (módulo 5)
- **Contas:** saldo de cada uma e se o mês anterior está fechado
- **Pendências:** contas com mês anterior aberto ("fechar fevereiro do PicPay")
- **Evolução:** gráfico do total guardado mês a mês, a partir dos fechamentos
- **Cômodos:** progresso geral e os próximos itens de prioridade alta

## Offline

O painel é a principal tela de consulta offline do PWA: mostra os últimos dados carregados, com a
data da última atualização visível.

## Decisões aplicadas

- "Total guardado" é a soma dos saldos das contas ativas (D22).
