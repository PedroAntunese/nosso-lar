# T2. Convite por QR Code

Spec: `docs/modulos/01-casal-e-acesso.md`. Decisões D07, D08, D28.

## Entregas

- Migration e modelo `couple_invites` (colunas da spec). O banco guarda só o **hash** do token
  (SHA-256); o token puro só existe no QR.
- `app/services/couple_invite.ts` com a regra pura de validade, testada: expirado (> 2 min),
  já usado, casal completo (2 membros), token desconhecido.
- Tela **Convidar** (`/convite`), aberta pelo avatar do painel: QR Code grande, contagem
  regressiva de 2 minutos, botão "Gerar outro" (invalida o anterior). Se o casal já tem 2
  pessoas, mostra isso em vez do QR. O QR aponta para `/convite/<token>` na URL pública do app
  (use `APP_URL` se existir; senão a origem da requisição).
- Entrada **pelo convite** (`/convite/<token>`): mostra "Você foi convidado(a) para o casal de
  <nome>" e o formulário de cadastro. Ao enviar, cria o usuário dentro do casal e marca o convite
  como usado **na mesma transação**; duas abas usando o mesmo token: só uma entra.
- Usuário já logado abrindo um convite: mostra que é preciso sair antes. Nesta versão, só conta
  nova entra por convite.
- Biblioteca de QR: `qrcode` (gerar SVG no servidor ou no cliente).
- Testes funcionais: convite válido entra; expirado, reutilizado, de casal cheio e inexistente
  são recusados com mensagem clara; o token puro não fica no banco.

## Fora do escopo
Sair do casal, remover membro, mais de 2 pessoas.

## Evidência específica
Prints da tela Convidar (com QR e contagem) e da entrada pelo convite.
