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

### P05. Saldo negativo é conferido no saldo total, não dia a dia (tarefa T3)
- Situação: D23 proíbe deixar o saldo negativo, sem dizer se vale a cada data ou só para o saldo
  da conta.
- Escolha provisória: vale o saldo total da conta (saldo inicial + todos os lançamentos). Um saque
  datado antes de um aporte é aceito se o saldo final não ficar negativo.
- Onde mudar: `checkEntryOperation` em `app/services/entry_rules.ts` (usa `balanceAfter`).

### P06. Data futura em lançamento (tarefa T3)
- Situação: a spec exige data a partir do mês de início da conta, mas nada diz sobre datas
  futuras.
- Escolha provisória: datas futuras são aceitas (o lançamento aparece no mês dessa data).
- Onde mudar: `checkEntryOperation` em `app/services/entry_rules.ts` e `app/validators/entry.ts`.

### P07. Conta arquivada é somente leitura; lançamento não muda de conta (tarefa T3)
- Situação: D25 diz que a conta arquivada não recebe lançamentos, mas não fala de editar a conta
  nem de editar ou excluir lançamentos antigos dela; também não fala de mover um lançamento de
  conta.
- Escolha provisória: conta arquivada não pode ser editada nem ter lançamento criado, editado ou
  excluído até ser desarquivada. Editar um lançamento não troca a conta dele.
- Onde mudar: `checkEntryOperation` (`app/services/entry_rules.ts`), `checkAccountUpdate`
  (`app/services/account_rules.ts`) e `updateEntryValidator` (`app/validators/entry.ts`).

### P08. O que conta como "mês fechado" (tarefa T3)
- Situação: `monthly_closures` guarda `reopened_at`, mas a T6 ainda não definiu se a reabertura
  apaga a linha ou só preenche essa coluna.
- Escolha provisória: o mês está fechado quando existe fechamento da conta e do mês com
  `reopened_at` vazio. A T6 precisa limpar `reopened_at` ao fechar de novo um mês reaberto.
- Onde mudar: `closedMonthsByAccount` em `app/utils/account_queries.ts`.
