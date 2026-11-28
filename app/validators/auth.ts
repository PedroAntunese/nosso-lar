import vine from '@vinejs/vine'

/** Cadastro: cria o usuário e um casal novo (D28). */
export const signupValidator = vine.compile(
  vine.object({
    fullName: vine.string().trim().minLength(2).maxLength(80),
    email: vine
      .string()
      .trim()
      .toLowerCase()
      .email()
      .maxLength(254)
      .unique({ table: 'users', column: 'email' }),
    password: vine.string().minLength(8).maxLength(128),
  })
)

export const loginValidator = vine.compile(
  vine.object({
    email: vine.string().trim().toLowerCase().email().maxLength(254),
    password: vine.string().minLength(1).maxLength(128),
  })
)
