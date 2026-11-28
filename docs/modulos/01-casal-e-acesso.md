# 1. Casal e acesso

## Objetivo

Cada pessoa entra com seu próprio login e as duas enxergam os mesmos dados do casal.

## Regras

- Login individual (D07). Todo dado de negócio pertence a um **casal**, não a um usuário.
- O primeiro usuário cria o casal ao se cadastrar.
- Convite por QR Code (D08):
  - gerado por quem já está no casal;
  - contém um token aleatório; o banco guarda só o hash;
  - expira em **2 minutos** e vale **uma vez**: ao ser usado, é marcado como consumido na mesma
    transação que vincula o novo usuário;
  - um casal tem no máximo 2 pessoas; gerar convite com o casal completo é bloqueado.
- Cada lançamento, fechamento e reabertura registra **quem** fez.

## Modelo

- `couples`: `id`, `created_at`
- `users`: `id`, `couple_id` (obrigatório), `full_name`, `email` (único), `password`, timestamps
- `couple_invites`: `id`, `couple_id`, `token_hash`, `created_by`, `expires_at`, `used_at`,
  `used_by`

## Implementado (T1)

- `/cadastro` cria o usuário e um casal novo, numa transação, e já abre a sessão. `/entrar` e
  `/sair` (POST). Visitante em `/` vai para `/boas-vindas`; em qualquer outra tela do app, para
  `/entrar`. Logado não abre as telas de visitante: vai para o painel.
- E-mail e senha errados dão a mesma mensagem ("E-mail ou senha incorretos."), para não revelar
  quais e-mails existem.
- O Inertia expõe a toda tela `user` (id, nome, e-mail, iniciais) e `couple` (id, `membersCount`),
  ambos `null` para visitante.
- `currentCoupleId(ctx)` (`app/utils/couple.ts`) devolve o casal do usuário logado. Toda consulta
  de negócio filtra por ele.
- `couple_invites` ainda não existe: é da T2.

## Telas

- Cadastro e login
- "Convidar parceiro(a)": mostra o QR Code com contagem regressiva e botão para gerar outro
- Entrada pelo convite: lê o QR, cria a conta e vincula ao casal

## Decisões aplicadas

- Login por e-mail e senha, em sessão (D28).
