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

## Implementado (T2)

- Tabela `couple_invites` (modelo `CoupleInvite`): só o **hash SHA-256** do token é gravado; o token
  puro existe apenas dentro do QR. `token_hash` é único.
- Regra pura em `app/services/couple_invite.ts` (`checkInvite`): recusa, nesta ordem, convite
  desconhecido, já usado, expirado (no instante de `expires_at` já não vale) e casal completo.
  Cada recusa tem mensagem em português (`refusalMessage`).
- `/convite` (logado): abrir a tela **gera um convite novo** e expira o anterior ainda aberto do
  mesmo casal, porque o token não dá para recuperar do banco. "Gerar outro" recarrega a rota. A
  contagem de 2 minutos é feita no aparelho, a partir dos segundos que o servidor informa. Com o
  casal completo, a tela só avisa isso e não gera convite. O QR é um SVG gerado no servidor
  (`qrcode`) e aponta para `<APP_URL ou origem da requisição>/convite/<token>`.
- `/convite/:token` (aberto): mostra "Você foi convidado(a) para o casal de <nome>" e o cadastro
  (mesmos campos e regras do `/cadastro`). Convite inválido mostra o motivo; quem já está logado
  vê que precisa sair antes (só conta nova entra por convite).
- `POST /convite/:token` cria o usuário no casal do convite e consome o convite **na mesma
  transação**, por um `UPDATE ... WHERE used_at IS NULL`: com duas abas no mesmo token, só uma
  entra. A contagem de membros é conferida de novo dentro da transação.
- **Meu perfil** (`/perfil`), aberto pelos avatares do painel: nome, e-mail e desde quando
  você usa o app; o perfil do par (nome, e-mail, desde quando está no casal) ou, se ele ainda
  não entrou, o botão "Convidar parceiro(a)"; e "Sair". O avatar do par no painel mostra as
  iniciais dele (prop compartilhada `couple.partner`).
- Variável opcional `APP_URL` (URL pública do app).
- A tela do convite não avisa sozinha quando o par entra: ao expirar, "Gerar outro" já mostra o
  casal completo.

## Telas

- Cadastro e login
- "Convidar parceiro(a)": mostra o QR Code com contagem regressiva e botão para gerar outro
- Entrada pelo convite: lê o QR, cria a conta e vincula ao casal

## Decisões aplicadas

- Login por e-mail e senha, em sessão (D28).
