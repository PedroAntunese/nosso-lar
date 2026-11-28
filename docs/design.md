# Design

Direção visual: app financeiro **escuro**, com destaque em **gradiente violeta → lavanda**,
cartões grandes de saldo, ações em botões redondos e navegação inferior. Pensado para celular
(PWA); no computador, o app aparece numa coluna centralizada.

Tokens em `inertia/css/app.css` (`@theme` do Tailwind 4). Use sempre os tokens, nunca hex solto
nos componentes.

## Cores

| Token | Hex | Uso |
| --- | --- | --- |
| `canvas` | `#0b0b0f` | Fundo do app |
| `backdrop` | `#16161c` | Fundo atrás da coluna do app, no computador |
| `surface` | `#18181d` | Campos, barra inferior, listas agrupadas |
| `surface-2` | `#222229` | Botões redondos, pílulas, avatares |
| `line` | `#2a2a32` | Bordas sutis |
| `ink` | `#f5f5f7` | Texto principal |
| `muted` | `#8b8b96` | Texto secundário, rótulos, eixos |
| `accent` | `#8b7cff` | Aba ativa, links, foco |
| `accent-strong` | `#5b4bff` | Início do gradiente |
| `accent-soft` | `#c4b8ff` | Fim do gradiente |
| `positive` | `#4ade80` | Aporte |
| `yield` | `#60a5fa` | Rendimento |
| `negative` | `#f87171` | Saque |
| `danger` | `#f87171` | Erro de formulário e alertas |

- **Lançamentos por tipo** (ícone, valor e totais, em todas as telas; `inertia/lib/entry_tone.ts`):
  aporte em `positive` (verde), rendimento em `yield` (azul), saque em `negative` (vermelho).
  `negative` tem o mesmo tom de `danger`, mas é outro token: saque não é erro.
- **Cartões de conta** usam a cor livre de cada conta (`#rrggbb`). O gradiente sai dela
  (`cardGradient` em `app/utils/card_color.ts`): início mais escuro, meio na cor, fim mais claro.
  O início escurece o quanto for preciso para o texto branco ter contraste 4,5:1.

## Tipografia

**Plus Jakarta Sans** (variável), hospedada no próprio app (`@fontsource`) para funcionar offline.

| Uso | Estilo |
| --- | --- |
| Valor principal (total guardado) | 34px, bold, `tabular-nums` |
| Valor do cartão | 24px, bold |
| Título de tela | 17px, semibold |
| Título de seção | 15px, semibold |
| Texto | 14px |
| Rótulo e data | 12px, `muted` |

Valores sempre com `tabular-nums` para alinharem em lista.

## Formas e espaço

- Raio: cartões 24px, campos e listas 16px, botões redondos 100%.
- Margem lateral da tela: 20px. Espaço entre seções: 28px.
- Botões redondos de ação: 56px, `surface-2` com borda `line`; rótulo de 12px embaixo.
- Alvo de toque mínimo: 44px.

## Componentes

- **Cartão de conta**: gradiente, saldo, instituição e situação do último mês. Carrossel
  horizontal com encaixe e indicador de pontos.
- **Ações rápidas**: Aporte, Rendimento, Saque, Fechar mês.
- **Linha de lançamento**: ícone redondo do tipo, título, conta e data, valor à direita na cor
  do tipo, com `+` ou `−`.
- **Controle segmentado**: pílula `surface` com a opção ativa em `canvas`.
- **Barra inferior**: Painel · Contas · Evolução · Cômodos. Aba ativa em `accent`.
- **Gráfico de evolução**: área com linha em gradiente; o mês selecionado ganha uma coluna em
  gradiente, ponto branco e etiqueta com o valor. Toque, mouse ou setas do teclado escolhem o
  mês. Base do eixo sempre em zero, para não exagerar o crescimento. Uma série só, sem legenda:
  o título nomeia o que é.

## Acessibilidade

- Contraste mínimo 4,5:1 para texto (`muted` sobre `canvas` dá 5,9:1).
- Entrada e saída nunca só pela cor: sempre com sinal `+`/`−` e ícone do tipo.
- O gráfico tem uma tabela equivalente para leitores de tela.
- Foco visível em `accent`.
