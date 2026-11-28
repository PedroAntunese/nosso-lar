/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

const WelcomeController = () => import('#controllers/welcome_controller')
const RegistrationsController = () => import('#controllers/registrations_controller')
const SessionsController = () => import('#controllers/sessions_controller')
const DashboardController = () => import('#controllers/dashboard_controller')
const AccountsController = () => import('#controllers/accounts_controller')
const EntriesController = () => import('#controllers/entries_controller')
const EvolutionController = () => import('#controllers/evolution_controller')
const RoomsController = () => import('#controllers/rooms_controller')

/*
| Visitante: só quem não está logado. Logado vai para o painel.
*/
router
  .group(() => {
    router.get('/boas-vindas', [WelcomeController, 'index']).as('welcome')
    router.get('/cadastro', [RegistrationsController, 'create']).as('signup')
    router.post('/cadastro', [RegistrationsController, 'store'])
    router.get('/entrar', [SessionsController, 'create']).as('login')
    router.post('/entrar', [SessionsController, 'store'])
  })
  .use(middleware.guest())

/*
| App: tudo exige login. Rotas novas entram neste grupo.
*/
router
  .group(() => {
    router.post('/sair', [SessionsController, 'destroy']).as('logout')
    router.get('/', [DashboardController, 'index']).as('dashboard')
    router.get('/contas', [AccountsController, 'index']).as('accounts')
    router.get('/contas/nova', [AccountsController, 'create']).as('accounts.create')
    router.post('/contas', [AccountsController, 'store']).as('accounts.store')
    router.get('/contas/:id', [AccountsController, 'show']).as('accounts.show')
    router.get('/contas/:id/editar', [AccountsController, 'edit']).as('accounts.edit')
    router.put('/contas/:id', [AccountsController, 'update']).as('accounts.update')
    router.post('/contas/:id/arquivar', [AccountsController, 'archive']).as('accounts.archive')
    router
      .post('/contas/:id/desarquivar', [AccountsController, 'unarchive'])
      .as('accounts.unarchive')
    router.post('/lancamentos', [EntriesController, 'store']).as('entries.store')
    router.put('/lancamentos/:id', [EntriesController, 'update']).as('entries.update')
    router.delete('/lancamentos/:id', [EntriesController, 'destroy']).as('entries.destroy')
    router.get('/evolucao', [EvolutionController, 'index']).as('evolution')
    router.get('/comodos', [RoomsController, 'index']).as('rooms')
  })
  .use(middleware.auth())
