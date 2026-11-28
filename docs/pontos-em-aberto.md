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
