# T7. Painel e Evolução com dados reais

Spec: `docs/modulos/07-painel.md`. Decisão D22.

## Entregas

- Painel: total guardado real (soma dos saldos das contas ativas). Bloco **Pendências** quando
  houver mês a fechar (use o serviço da T6). Bloco **Cômodos** com progresso geral e até 3 itens
  pendentes de prioridade alta (use `room_progress.ts` da T5, se já estiver na branch; se não
  estiver, deixe esse bloco de fora e diga no relatório).
- Evolução: histórico do total guardado no fim de cada mês, desde o menor mês de início entre as
  contas, calculado a partir dos lançamentos (`app/services/evolution.ts`, puro, com testes).
  Meses com todas as contas fechadas aparecem marcados como conferidos na etiqueta do gráfico.
  Aportes e rendimentos do período, busca e filtro com dados reais.
- **Remova `app/services/demo_data.ts`** e tudo que ainda depende dele.
- Estados vazios: casal sem contas (painel convida a criar a primeira), conta sem lançamentos,
  evolução com menos de 2 meses.

## Evidência específica
Prints: painel e evolução com o seeder de demonstração, e painel de um casal novo (vazio).
