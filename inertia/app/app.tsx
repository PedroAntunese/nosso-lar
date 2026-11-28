/// <reference path="../../adonisrc.ts" />
/// <reference path="../../config/inertia.ts" />
/// <reference path="../../config/auth.ts" />

import '../css/app.css'
import { createRoot } from 'react-dom/client'
import { createInertiaApp } from '@inertiajs/react'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'
import { registerServiceWorker } from '~/lib/offline'

const appName = import.meta.env.VITE_APP_NAME || 'Nosso Lar'

const pages = import.meta.glob('../pages/**/*.tsx')

registerServiceWorker(pages)

createInertiaApp({
  progress: { color: '#8b7cff' },

  title: (title) => (title ? `${title} · ${appName}` : appName),

  resolve: (name) => {
    return resolvePageComponent(`../pages/${name}.tsx`, pages)
  },

  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />)
  },
})
