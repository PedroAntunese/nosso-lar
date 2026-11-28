/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'

const AppPagesController = () => import('#controllers/app_pages_controller')

router.get('/', [AppPagesController, 'dashboard']).as('dashboard')
router.get('/boas-vindas', [AppPagesController, 'welcome']).as('welcome')
router.get('/contas', [AppPagesController, 'accounts']).as('accounts')
router.get('/evolucao', [AppPagesController, 'evolution']).as('evolution')
router.get('/comodos', [AppPagesController, 'rooms']).as('rooms')
