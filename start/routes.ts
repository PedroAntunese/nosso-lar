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
const GoalsController = () => import('#controllers/goals_controller')
const RoomsController = () => import('#controllers/rooms_controller')
const RoomItemsController = () => import('#controllers/room_items_controller')
const RoomQuotesController = () => import('#controllers/room_quotes_controller')
const RoomPhotosController = () => import('#controllers/room_photos_controller')
const ClosuresController = () => import('#controllers/closures_controller')
const ExportsController = () => import('#controllers/exports_controller')
const ProfileController = () => import('#controllers/profile_controller')
const BatchClosuresController = () => import('#controllers/batch_closures_controller')

// Ids nas rotas são sempre numéricos; outra coisa já dá 404.
router.where('id', router.matchers.number())
// Mês de competência nas rotas de fechamento: AAAA-MM.
router.where('month', { match: /^\d{4}-(0[1-9]|1[0-2])$/ })
const InvitesController = () => import('#controllers/invites_controller')

/*
| Saúde: o Render chama esta rota para saber se o app subiu. Aberta, leve e sem banco
| (o plano grátis adormece o app; a checagem não deve depender de nada externo).
*/
router.get('/saude', ({ response }) => response.ok({ status: 'ok' })).as('health')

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
    router.get('/contas/nova', [AccountsController, 'create']).as('accounts.create')
    router.post('/contas', [AccountsController, 'store']).as('accounts.store')
    router.get('/contas/:id', [AccountsController, 'show']).as('accounts.show')
    router.get('/contas/:id/editar', [AccountsController, 'edit']).as('accounts.edit')
    router.put('/contas/:id', [AccountsController, 'update']).as('accounts.update')
    router.post('/contas/:id/arquivar', [AccountsController, 'archive']).as('accounts.archive')
    router
      .post('/contas/:id/desarquivar', [AccountsController, 'unarchive'])
      .as('accounts.unarchive')
    router.get('/contas/:id/fechar/:month', [ClosuresController, 'show']).as('closures.show')
    router.post('/contas/:id/fechar/:month', [ClosuresController, 'store']).as('closures.store')
    router.post('/contas/:id/reabrir/:month', [ClosuresController, 'reopen']).as('closures.reopen')
    router.get('/fechar-mes', [BatchClosuresController, 'show']).as('closures.batch')
    router.post('/fechar-mes', [BatchClosuresController, 'store']).as('closures.batch.store')
    router.post('/lancamentos', [EntriesController, 'store']).as('entries.store')
    router.put('/lancamentos/:id', [EntriesController, 'update']).as('entries.update')
    router.delete('/lancamentos/:id', [EntriesController, 'destroy']).as('entries.destroy')
    router.get('/evolucao', [EvolutionController, 'index']).as('evolution')
    router.get('/meta', [GoalsController, 'show']).as('goal')
    router.put('/meta', [GoalsController, 'save']).as('goal.save')
    router.get('/exportar', [ExportsController, 'download']).as('export')
    router.get('/comodos', [RoomsController, 'index']).as('rooms')
    router.post('/comodos', [RoomsController, 'store']).as('rooms.store')
    router.get('/comodos/:id', [RoomsController, 'show']).as('rooms.show')
    router.patch('/comodos/:id', [RoomsController, 'update']).as('rooms.update')
    router.post('/comodos/:id/mover', [RoomsController, 'move']).as('rooms.move')
    router.delete('/comodos/:id', [RoomsController, 'destroy']).as('rooms.destroy')
    router.post('/comodos/:id/itens', [RoomItemsController, 'store']).as('items.store')

    router.get('/itens/:id', [RoomItemsController, 'show']).as('items.show')
    router.patch('/itens/:id', [RoomItemsController, 'update']).as('items.update')
    router.delete('/itens/:id', [RoomItemsController, 'destroy']).as('items.destroy')
    router.post('/itens/:id/comprar', [RoomItemsController, 'purchase']).as('items.purchase')
    router.post('/itens/:id/desfazer-compra', [RoomItemsController, 'unpurchase'])
    router.post('/itens/:id/orcamentos', [RoomQuotesController, 'store']).as('quotes.store')
    router.post('/itens/:id/fotos', [RoomPhotosController, 'store']).as('photos.store')

    router.patch('/orcamentos/:id', [RoomQuotesController, 'update']).as('quotes.update')
    router.delete('/orcamentos/:id', [RoomQuotesController, 'destroy']).as('quotes.destroy')

    router.get('/fotos/:id', [RoomPhotosController, 'show']).as('photos.show')
    router.delete('/fotos/:id', [RoomPhotosController, 'destroy']).as('photos.destroy')
    router.get('/convite', [InvitesController, 'index']).as('invite')
    router.get('/perfil', [ProfileController, 'show']).as('profile')
  })
  .use(middleware.auth())
