/*
|--------------------------------------------------------------------------
| Mensagens de validação em português
|--------------------------------------------------------------------------
|
| Preload: troca as mensagens padrão do VineJS. Os nomes dos campos entram
| em `fields`; ao criar um validator novo, acrescente os campos dele aqui.
|
*/

import vine, { SimpleMessagesProvider } from '@vinejs/vine'

vine.messagesProvider = new SimpleMessagesProvider(
  {
    'required': 'Preencha o campo {{ field }}.',
    'string': 'O campo {{ field }} deve ser um texto.',
    'email': 'Informe um e-mail válido.',
    'minLength': 'O campo {{ field }} deve ter pelo menos {{ min }} caracteres.',
    'maxLength': 'O campo {{ field }} deve ter no máximo {{ max }} caracteres.',
    'number': 'O campo {{ field }} deve ser um número.',
    'url': 'Informe um link completo, começando com http:// ou https://.',
    'enum': 'Escolha uma opção válida em {{ field }}.',
    'positive': 'O campo {{ field }} deve ser maior que zero.',
    'withoutDecimals': 'O campo {{ field }} deve ser um número inteiro.',
    'database.unique': 'Já existe uma conta com este {{ field }}.',
    'database.exists': 'Não encontramos este {{ field }}.',
    'color.regex': 'Escolha uma cor válida para o cartão.',
    'distinct': 'Cada conta só pode aparecer uma vez.',
    'items.minLength': 'Escolha ao menos uma conta para fechar.',
  },
  {
    fullName: 'nome',
    name: 'nome',
    kind: 'tipo',
    priority: 'prioridade',
    productUrl: 'link',
    url: 'link',
    amount: 'valor',
    supplier: 'fornecedor',
    note: 'observação',
    quoteId: 'orçamento',
    email: 'e-mail',
    password: 'senha',
    institution: 'instituição',
    color: 'cor',
    openingBalance: 'saldo inicial',
    trackingSince: 'mês de início',
    accountId: 'conta',
    type: 'tipo',
    occurredOn: 'data',
    reportedBalance: 'saldo no banco',
  }
)
