# R. Revisão final

Revisar todo o trabalho da branch `feat/mvp` comparado com `main`. **Não corrija nada**: só
relate. As correções serão decididas com o casal.

## O que verificar

1. Rode as verificações de "Pronto quando" de `docs/tarefas/README.md` na ponta da branch e
   relate o resultado.
2. Faça uma revisão de correção (bugs reais), com atenção especial a:
   - dinheiro: qualquer `float`, arredondamento ou soma fora de `money.ts`;
   - isolamento entre casais: alguma consulta ou rota sem filtro por casal;
   - regras D14, D21, D23, D25, D26 aplicadas no **servidor**, não só na tela;
   - convite: hash do token, expiração, uso único sob concorrência;
   - fotos: rota autenticada, validação de tipo pelo conteúdo e não só pela extensão;
   - service worker guardando algo que não devia (POST, outro usuário, exportação).
3. Compare a implementação com `docs/decisoes.md` e liste divergências.
4. Liste os provisórios de `docs/pontos-em-aberto.md` e diga, para cada um, se a escolha parece
   razoável.

## Relatório

Achados em ordem de gravidade, cada um com arquivo:linha, o problema, um cenário concreto que
quebra e a correção sugerida. Separe "bug", "risco" e "melhoria".
