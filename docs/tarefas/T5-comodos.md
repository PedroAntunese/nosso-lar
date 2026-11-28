# T5. Cômodos

Spec: `docs/modulos/06-comodos.md`. Decisões D03, D17–D19, D29, D30.

## Entregas

- Migrations e modelos: `rooms`, `room_items`, `room_item_quotes`, `room_item_photos`
  (`room_item_id`, `path`, `position`, timestamps). Não use a coluna `photo_path` da spec antiga.
- `app/services/room_progress.ts`, puro, com testes: progresso por cômodo e geral (% de itens
  comprados, inteiro; cômodo vazio = 0%), menor orçamento de um item.
- `/comodos`: lista de cômodos com barra de progresso e progresso geral no topo; criar, renomear,
  reordenar (subir/descer) e excluir cômodo. Excluir com itens pede confirmação dizendo quantos
  itens serão apagados (D30) e apaga itens, orçamentos e **arquivos** de foto.
- `/comodos/<id>`: itens agrupados por prioridade, filtro pendente/comprado.
- Item: nome, tipo (produto/serviço), prioridade, link, valor opcional, até 3 fotos, orçamentos
  (fornecedor, valor, link, observação) lado a lado com o menor destacado, marcar como comprado
  escolhendo um orçamento.
- Fotos (D29): até 3 por item, 5 MB, JPG/PNG/WebP, redimensionadas com `sharp` para no máximo
  1600 px no lado maior, gravadas fora de `public/` (ex.: `storage/uploads/`, no `.gitignore`)
  e servidas por rota **autenticada** que confere se o item é do casal.
- Testes funcionais: CRUD, limite de fotos e tamanho, casal não vê foto de outro, exclusão em
  cascata remove os arquivos.

## Evidência específica
Prints: lista de cômodos, cômodo com itens, item com fotos e orçamentos, confirmação de exclusão.
