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
    'database.unique': 'Já existe uma conta com este {{ field }}.',
    'database.exists': 'Não encontramos este {{ field }}.',
  },
  {
    fullName: 'nome',
    email: 'e-mail',
    password: 'senha',
  }
)
