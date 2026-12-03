# Decisões

Registro do que já foi decidido. Quando uma decisão mudar, atualize aqui e no módulo afetado.

## Infraestrutura

- **D01. Stack:** AdonisJS 6 + Inertia + React + TypeScript, como PWA instalável com consulta
  offline.
- **D02. Banco:** SQLite em desenvolvimento e nos testes (suficiente para um casal, um arquivo só);
  **Postgres do Supabase em produção** (revisado em 2026-12-03: o disco do plano grátis do Render é
  apagado a cada deploy, então o SQLite não pode ficar lá). Escolha por `DB_CONNECTION`
  (`sqlite` padrão | `pg`), com a connection string do Session pooler. As mesmas migrações valem
  para os dois; a suíte inteira roda nos dois.
- **D03. Fotos:** servidas sempre por rota autenticada, nunca por URL pública. Guardadas em disco
  local em desenvolvimento e nos testes (`storage/uploads`) e no **Supabase Storage** em produção
  (bucket privado, pela API compatível com S3; revisado em 2026-12-03, pelo mesmo motivo da D02).
  Escolha por `DRIVE_DISK` (`fs` padrão | `s3`), com o `@adonisjs/drive`.
- **D04. Repositório próprio**, separado do app de casamento.
- **D05. Primeira versão** no plano gratuito do **Render** (web service Node, região Virginia), com
  o **Supabase** grátis para banco e fotos, para demonstração e testes (revisado em 2026-12-03: a
  Oracle Cloud pediu CNPJ e o Google Cloud pediu pré-pagamento). O app dorme após 15 minutos sem
  uso e o Supabase pausa após 1 semana sem uso. O Supabase fica na mesma região do Render
  (`us-east-1`), porque cada tela faz várias consultas. Blueprint em `render.yaml` e passo a passo em
  [deploy-render.md](deploy-render.md).

## Dinheiro

- **D06. Centavos inteiros.** Todos os valores são guardados e calculados como inteiros em
  centavos. Nada de `float` em cálculo ou coluna.

## Casal e acesso

- **D07. Login individual.** Cada pessoa do casal tem seu próprio login.
- **D08. Convite por QR Code.** Quem cria o casal gera um QR Code; o segundo entra por ele. O
  código vale até **2 minutos** e é de **uso único**.

## Contas e lançamentos

- **D09. Contas livres.** O casal cadastra qualquer conta (ex.: PicPay). O saldo não é digitado: é
  a **soma dos lançamentos**.
- **D10. Três tipos de lançamento:** aporte, rendimento e saque, todos manuais.
- **D11. Vários rendimentos** por conta no mesmo mês são permitidos.

## Fechamento mensal

- **D12. Fechamento por conta e por mês.**
- **D13. Conferência:** `saldo inicial + aportes + rendimentos − saques` comparado ao saldo
  informado pelo banco. O mês fecha se a diferença absoluta for de até **R$ 0,05** (5 centavos).
- **D14. Mês fechado fica travado.** Nenhum lançamento daquele mês pode ser criado, editado ou
  excluído.
- **D15. Correção por reabertura.** Para corrigir, reabre-se o mês; o app avisa quais meses
  seguintes daquela conta estão fechados e podem ficar inconsistentes.

## Meta

- **D16. Dois modos de cálculo**, à escolha do casal:
  - **Por data-alvo:** `valor que falta ÷ meses restantes` dá o quanto guardar por mês.
  - **Por valor mensal:** o casal define quanto guarda por mês, sem data; o app projeta quando a
    meta será atingida.

## Cômodos

- **D17. "Enxoval" passa a se chamar "Cômodos".**
- **D18. Itens ou serviços livres** dentro de cada cômodo, com foto, prioridade, link do produto,
  **vários orçamentos** (com fornecedor) para comparar e valor opcional.
- **D19. Progresso** do cômodo é a **% de itens comprados**.

## Exportação

- **D20. Exportação para planilha aprovada.**

## Decididas em 28/11/2026 (antigos pontos em aberto)

- **D21. Saldo inicial na conta.** A conta tem `saldo inicial` e `mês de início` (`YYYY-MM`). O
  primeiro mês acompanhado usa o saldo inicial como ponto de partida da conferência. Não há
  lançamentos antes do mês de início.
- **D22. "Já investido" = total guardado** = soma dos saldos das contas ativas (saldo inicial +
  aportes + rendimentos − saques).
- **D23. Saque maior que o saldo é bloqueado.** Nenhuma operação (criar, editar ou excluir
  lançamento) pode deixar o saldo da conta negativo.
- **D24. Não existe conta "não recebe aportes"** na primeira versão.
- **D25. Arquivar exige saldo zero.** A conta arquivada some do painel, da lista de contas ativas
  e das pendências de fechamento; não recebe lançamentos; o histórico fica; pode ser desarquivada.
- **D26. Meses fecham em ordem**, por conta: só fecha o mês M se M−1 estiver fechado ou se M for o
  mês de início.
- **D27. Offline só para consulta.** Lançar, fechar e editar exigem internet.
- **D28. Login por e-mail e senha**, em sessão.
- **D29. Fotos:** até 3 por item, 5 MB cada, JPG, PNG ou WebP, redimensionadas para no máximo
  1600 px no lado maior.
- **D30. Excluir cômodo com itens:** pede confirmação dizendo quantos itens serão apagados e exclui
  junto itens, orçamentos e arquivos de foto.

## Ajustes de design em 28/11/2026

- **D31. Cores por tipo de lançamento:** aporte verde, rendimento azul, saque vermelho (substitui
  a regra anterior de saque em cor neutra). Sempre com sinal e ícone, nunca só a cor.
- **D32. Cor do cartão livre**, escolhida num seletor de cor; o cartão continua em gradiente.
- **D33. Meu perfil** (`/perfil`) substitui o menu do avatar: dados de quem está logado, perfil
  do par ou convite, e sair.
- **D34. Painel enxuto:** a meta mostra só quanto falta; o bloco de cômodos só aparece depois do
  primeiro item comprado.
- **D35. Fechar mês mostra todas as contas** com a situação de cada uma, e permite fechar várias
  de uma vez. No fechamento em conjunto, ou todas fecham ou nenhuma.
