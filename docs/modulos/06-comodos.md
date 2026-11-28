# 6. Cômodos

Antigo "Enxoval" (D17).

## Objetivo

Planejar o que comprar ou contratar para cada cômodo do apartamento, comparar orçamentos e
acompanhar o que já foi comprado.

## Regras

- O casal cria cômodos livremente (ex.: Cozinha, Quarto, Sala).
- Cada cômodo tem **itens ou serviços livres** (D18), com:
  - nome e tipo (`item` ou `serviço`);
  - **foto** (opcional), guardada em disco e servida por rota autenticada (D03);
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
  (`high` | `medium` | `low`), `product_url`, `amount_cents` (nulo), `photo_path` (nulo),
  `purchased_at` (nulo), `chosen_quote_id` (nulo), timestamps
- `room_item_quotes`: `id`, `room_item_id`, `supplier`, `amount_cents`, `url`, `note`, timestamps

## Telas

- Lista de cômodos com barra de progresso
- Cômodo: itens agrupados por prioridade, filtro pendente/comprado
- Item: foto, link, orçamentos lado a lado com o menor destacado

## Decisões aplicadas

- Fotos: até 3 por item, 5 MB, JPG/PNG/WebP, redimensionadas a 1600 px (D29). Tabela `room_item_photos` em vez de `photo_path`.
- Excluir cômodo com itens: confirmação com a contagem e exclusão em conjunto (D30).
