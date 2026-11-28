# T9. PWA instalável com consulta offline

Decisões D01 e D27. Spec do painel: seção "Offline" de `docs/modulos/07-painel.md`.

## Entregas

- Manifesto (`nome: Nosso Lar`, `display: standalone`, `theme_color`/`background_color`
  `#0b0b0f`, `lang: pt-BR`) e ícones 192, 512 e maskable gerados a partir de um ícone simples
  no visual do app (gradiente da marca).
- Service worker (pode usar `vite-plugin-pwa` com estratégia própria, ou escrito à mão):
  - arquivos estáticos (JS, CSS, fontes, ícones) em cache;
  - páginas: **rede primeiro, cache se offline**, tanto o HTML quanto as respostas JSON do
    Inertia (requisições com cabeçalho `X-Inertia`); guardar as duas variantes separadas;
  - **nunca** guardar em cache respostas de POST/PUT/DELETE, `/exportar` nem fotos de outros
    casais (fotos só do usuário logado, e limpar o cache ao sair);
  - ao sair (`/sair`), apagar os caches de páginas.
- Faixa discreta "Offline · dados de <data e hora>" quando a página veio do cache. Botões de
  lançar, fechar e editar ficam desabilitados offline, com aviso (D27).
- Testar no navegador do Orca em `localhost` (contexto seguro): instalar, carregar painel,
  cortar a rede (`ORCA network` / modo offline do navegador, ou derrubar o servidor), navegar
  entre Painel, Contas e Evolução já visitados.

## Evidência específica
Prints: painel offline com a faixa, e o relatório do Lighthouse ou do DevTools mostrando o app
instalável (se não for possível gerar, descreva como verificou).
