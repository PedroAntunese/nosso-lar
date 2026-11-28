# 6. Cômodos

Antigo "Enxoval" (D17).

## Objetivo

Planejar o que comprar ou contratar para cada cômodo do apartamento, comparar orçamentos e
acompanhar o que já foi comprado.

## Regras

- O casal cria cômodos livremente (ex.: Cozinha, Quarto, Sala).
- Cada cômodo tem **itens ou serviços livres** (D18), com:
  - nome e tipo (`item` ou `serviço`);
  - até **3 fotos** (opcionais), guardadas em disco e servidas por rota autenticada (D03, D29);
  - **prioridade** (alta, média, baixa);
  - **link do produto** (opcional);
  - **valor opcional**;
  - **vários orçamentos**, cada um com fornecedor, valor, link e observação, para comparar;
  - status: pendente ou comprado.
- Ao marcar como comprado, o casal pode escolher um dos orçamentos como o fechado; o valor pago
  passa a ser o dele.
- **Progresso do cômodo = itens comprados ÷ total de itens**, em % (D19). Cômodo sem itens mostra
  0%. O progresso geral soma todos os itens de todos os cômodos.
- Os valores dos itens e orçamentos **não** entram no saldo das contas nem na meta.

## Modelo

- `rooms`: `id`, `couple_id`, `name`, `position`, timestamps
- `room_items`: `id`, `room_id`, `kind` (`product` | `service`), `name`, `priority`
  (`high` | `medium` | `low`), `product_url`, `amount_cents` (nulo), `purchased_at` (nulo),
  `chosen_quote_id` (nulo, sem chave estrangeira), timestamps
- `room_item_quotes`: `id`, `room_item_id`, `supplier`, `amount_cents`, `url`, `note`, timestamps
- `room_item_photos`: `id`, `room_item_id`, `path` (nome do arquivo em `storage/uploads/`),
  `position`, timestamps

## Telas e rotas

Tudo exige login e é filtrado pelo casal; registro de outro casal responde 404.

- `/comodos`: lista com barra de progresso e progresso geral no topo. O lápis liga o modo de
  edição: subir/descer (`POST /comodos/:id/mover`), renomear (`PATCH /comodos/:id`) e excluir
  (`DELETE /comodos/:id`, com confirmação que diz quantos itens serão apagados, D30). Criar:
  `POST /comodos`.
- `/comodos/:id`: itens agrupados por prioridade (alta, média, baixa), filtro todos/pendentes/
  comprados no próprio navegador; cria item em `POST /comodos/:id/itens`.
- `/itens/:id`: dados do item (editar `PATCH`, excluir `DELETE`), comprar (`POST .../comprar`,
  com `quoteId` opcional) e desfazer (`POST .../desfazer-compra`), fotos (`POST .../fotos`,
  `DELETE /fotos/:id`) e orçamentos lado a lado, com o menor destacado (`POST .../orcamentos`,
  `PATCH` e `DELETE /orcamentos/:id`).
- `GET /fotos/:id`: serve a foto, só se o item for do casal logado.

Detalhes e suposições provisórias: P05 a P08 em [pontos-em-aberto.md](../pontos-em-aberto.md).
Regras puras em `app/services/room_progress.ts`; fotos em `app/services/photo_storage.ts`;
exclusão em cascata (linhas e arquivos) em `app/services/room_deletion.ts`.

## Decisões aplicadas

- Fotos: até 3 por item, 5 MB, JPG/PNG/WebP, redimensionadas a 1600 px (D29). Tabela `room_item_photos` em vez de `photo_path`.
- Excluir cômodo com itens: confirmação com a contagem e exclusão em conjunto (D30).
