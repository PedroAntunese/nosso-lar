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
const EvolutionController = () => import('#controllers/evolution_controller')
const RoomsController = () => import('#controllers/rooms_controller')
const InvitesController = () => import('#controllers/invites_controller')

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
| Entrada pelo convite (D08): aberta a quem não está logado. Quem já está logado
| vê, na própria tela, que precisa sair antes.
*/
router.get('/convite/:token', [InvitesController, 'show']).as('invite.show')
router.post('/convite/:token', [InvitesController, 'store']).as('invite.store')

/*
| App: tudo exige login. Rotas novas entram neste grupo.
*/
router
  .group(() => {
    router.post('/sair', [SessionsController, 'destroy']).as('logout')
    router.get('/', [DashboardController, 'index']).as('dashboard')
    router.get('/contas', [AccountsController, 'index']).as('accounts')
    router.get('/evolucao', [EvolutionController, 'index']).as('evolution')
    router.get('/comodos', [RoomsController, 'index']).as('rooms')
    router.get('/convite', [InvitesController, 'index']).as('invite')
  })
  .use(middleware.auth())
