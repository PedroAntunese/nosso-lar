/**
 * Iniciais para o avatar: primeira letra do primeiro e do último nome, em
 * maiúsculas ("Maria da Silva" -> "MS"). Um nome só dá uma letra. Sem nome,
 * usa a primeira letra do e-mail.
 */
export function initialsOf(fullName: string | null | undefined, email = ''): string {
  const words = (fullName ?? '').trim().split(/\s+/).filter(Boolean)
  const letters =
    words.length === 0
      ? [email.trim()]
      : words.length === 1
        ? [words[0]]
        : [words[0], words[words.length - 1]]

  return letters
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase('pt-BR')
}
