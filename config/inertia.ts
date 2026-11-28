import { defineConfig } from '@adonisjs/inertia'
import type { InferSharedProps } from '@adonisjs/inertia/types'
import db from '@adonisjs/lucid/services/db'
import { initialsOf } from '#utils/initials'

const inertiaConfig = defineConfig({
  /**
   * Path to the Edge view that will be used as the root view for Inertia responses
   */
  rootView: 'inertia_layout',

  /**
   * Data that should be shared with all rendered pages
   */
  sharedData: {
    /** Usuário logado (ou `null` para visitante). */
    user: (ctx) =>
      ctx.inertia.always(() => {
        const user = ctx.auth?.user
        if (!user) return null
        return {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          initials: initialsOf(user.fullName, user.email),
        }
      }),

    /**
     * Casal do usuário logado: quantas pessoas já estão nele (1 ou 2) e o par, se já
     * entrou (nome e iniciais, para o avatar do painel).
     */
    couple: (ctx) =>
      ctx.inertia.always(async () => {
        const user = ctx.auth?.user
        if (!user) return null
        const members: { id: number; full_name: string | null; email: string }[] = await db
          .from('users')
          .where('couple_id', user.coupleId)
          .select('id', 'full_name', 'email')
        const partner = members.find((member) => member.id !== user.id)
        return {
          id: user.coupleId,
          membersCount: members.length,
          partner: partner
            ? {
                fullName: partner.full_name,
                initials: initialsOf(partner.full_name, partner.email),
              }
            : null,
        }
      }),
  },

  /**
   * Options for the server-side rendering
   */
  ssr: {
    enabled: false,
    entrypoint: 'inertia/app/ssr.tsx',
  },
})

export default inertiaConfig

declare module '@adonisjs/inertia/types' {
  export interface SharedProps extends InferSharedProps<typeof inertiaConfig> {}
}
