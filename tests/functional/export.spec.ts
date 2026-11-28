import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import ExcelJS from 'exceljs'
import { DateTime } from 'luxon'
import MonthlyClosure from '#models/monthly_closure'
import Goal from '#models/goal'
import Room from '#models/room'
import RoomItem from '#models/room_item'
import RoomItemQuote from '#models/room_item_quote'
import { SHEET_NAMES } from '#services/export_rows'
import { closeMonth, createAccount, createEntry, createUser } from '#tests/helpers'
import { UserFactory } from '#database/factories/user_factory'

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

// O cliente de teste só lê JSON e texto; para o .xlsx guardamos os bytes.
ApiRequest.addParser(XLSX_MIME, (response, callback) => {
  const chunks: Buffer[] = []
  response.on('data', (chunk: Buffer) => chunks.push(chunk))
  response.on('end', () => callback(null, Buffer.concat(chunks)))
})

async function openWorkbook(body: unknown) {
  const workbook = new ExcelJS.Workbook()
  // O tipo de Buffer do exceljs é mais antigo que o do Node; os bytes são os mesmos.
  await workbook.xlsx.load(body as Parameters<typeof workbook.xlsx.load>[0])
  return workbook
}

/** Valores das linhas de uma aba, sem o cabeçalho. */
function rowsOf(workbook: ExcelJS.Workbook, name: string): unknown[][] {
  const sheet = workbook.getWorksheet(name)!
  const rows: unknown[][] = []
  sheet.eachRow((row, index) => {
    if (index > 1) rows.push((row.values as unknown[]).slice(1))
  })
  return rows
}

async function seedCouple(user: Awaited<ReturnType<typeof createUser>>, tag: string) {
  const account = await createAccount(user, {
    name: `PicPay ${tag}`,
    institution: `Banco ${tag}`,
    openingBalanceCents: 100_00,
    trackingSince: '2026-03',
  })
  await createEntry(account, user, 'deposit', 500_00, '2026-03-10', `Aporte ${tag}`)
  await createEntry(account, user, 'yield', 12_34, '2026-03-31')
  await createEntry(account, user, 'withdrawal', 50_00, '2026-04-02', 'Saque de teste')
  await closeMonth(account, user, '2026-03')
  await Goal.create({
    coupleId: user.coupleId,
    targetCents: 10_000_00,
    mode: 'by_date',
    targetMonth: '2027-06',
    monthlyAmountCents: null,
  })
  const room = await Room.create({ coupleId: user.coupleId, name: `Cozinha ${tag}`, position: 0 })
  const item = await RoomItem.create({
    roomId: room.id,
    name: `Geladeira ${tag}`,
    kind: 'product',
    priority: 'high',
    amountCents: 3_500_00,
    productUrl: 'https://loja.example/geladeira',
  })
  await RoomItemQuote.create({
    roomItemId: item.id,
    supplier: `Loja ${tag}`,
    amountCents: 3_299_90,
    url: null,
    note: null,
  })
  return account
}

test.group('Exportação', () => {
  test('visitante é mandado para o login', async ({ client, assert }) => {
    const response = await client.get('/exportar').redirects(0)
    response.assertStatus(302)
    assert.equal(response.header('location'), '/entrar')
  })

  test('baixa um .xlsx válido com as seis abas e os dados do casal', async ({ client, assert }) => {
    const user = await createUser()
    await seedCouple(user, 'A')

    const response = await client.get('/exportar').loginAs(user)
    response.assertStatus(200)
    response.assertHeader('content-type', XLSX_MIME)
    const today = DateTime.now().toISODate()
    assert.equal(
      response.header('content-disposition'),
      `attachment; filename="nosso-lar-${today}.xlsx"`
    )

    const workbook = await openWorkbook(response.body())
    assert.deepEqual(
      workbook.worksheets.map((sheet) => sheet.name),
      [...SHEET_NAMES]
    )

    // Contas: saldo = 100 + 500 + 12,34 − 50 = 562,34, número com formato de moeda.
    const accounts = rowsOf(workbook, 'Contas')
    assert.deepEqual(accounts, [['PicPay A', 'Banco A', 562.34, 'Não']])
    assert.include(workbook.getWorksheet('Contas')!.getCell('C2').numFmt, 'R$')

    // Lançamentos: data de verdade, valor numérico, ordem por data.
    const entries = rowsOf(workbook, 'Lançamentos')
    assert.lengthOf(entries, 3)
    assert.instanceOf(entries[0][0], Date)
    assert.equal((entries[0][0] as Date).toISOString(), '2026-03-10T00:00:00.000Z')
    assert.deepEqual(entries[0].slice(1), ['PicPay A', 'Aporte', 500, 'Aporte A', user.fullName])
    assert.deepEqual(
      entries.map((row) => [row[2], row[3]]),
      [
        ['Aporte', 500],
        ['Rendimento', 12.34],
        ['Saque', 50],
      ]
    )
    assert.equal(workbook.getWorksheet('Lançamentos')!.getCell('A2').numFmt, 'dd/mm/yyyy')

    // Fechamentos
    const closures = rowsOf(workbook, 'Fechamentos')
    assert.lengthOf(closures, 1)
    assert.equal(closures[0][0], 'PicPay A')
    assert.equal((closures[0][1] as Date).toISOString(), '2026-03-01T00:00:00.000Z')
    assert.equal(closures[0][9], user.fullName)
    assert.instanceOf(closures[0][10], Date)

    // Meta
    const goal = rowsOf(workbook, 'Meta')
    assert.deepEqual(
      [goal[0][0], goal[0][1], goal[0][3], goal[0][4]],
      [10_000, 'Por data-alvo', 562.34, 9_437.66]
    )
    assert.equal((goal[0][2] as Date).toISOString(), '2027-06-01T00:00:00.000Z')

    // Cômodos e Orçamentos
    assert.deepEqual(rowsOf(workbook, 'Cômodos'), [
      [
        'Cozinha A',
        'Geladeira A',
        'Produto',
        'Alta',
        'Pendente',
        3_500,
        'https://loja.example/geladeira',
      ],
    ])
    assert.deepEqual(rowsOf(workbook, 'Orçamentos'), [
      ['Cozinha A', 'Geladeira A', 'Loja A', 3_299.9],
    ])
  })

  test('casal sem nada cadastrado baixa o arquivo só com cabeçalhos', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const response = await client.get('/exportar').loginAs(user)
    response.assertStatus(200)

    const workbook = await openWorkbook(response.body())
    assert.deepEqual(
      workbook.worksheets.map((sheet) => sheet.name),
      [...SHEET_NAMES]
    )
    for (const name of SHEET_NAMES) assert.lengthOf(rowsOf(workbook, name), 0, name)
    assert.equal(workbook.getWorksheet('Contas')!.getCell('A1').value, 'Nome')
  })

  test('um casal nunca exporta dados de outro', async ({ client, assert }) => {
    const userA = await createUser()
    const userB = await createUser()
    await seedCouple(userA, 'A')
    await seedCouple(userB, 'B')

    // O parceiro de A também lança; sai com o nome dele, e só no casal de A.
    const partnerA = await UserFactory.merge({
      coupleId: userA.coupleId,
      fullName: 'Par de A',
    }).create()
    const extra = await createAccount(userA, { name: 'Segunda de A' })
    await createEntry(extra, partnerA, 'deposit', 10_00, '2026-05-01')

    const response = await client.get('/exportar').loginAs(userA)
    response.assertStatus(200)
    const workbook = await openWorkbook(response.body())

    const everything = workbook.worksheets.flatMap((sheet) => {
      const values: unknown[] = []
      sheet.eachRow((row) => values.push(...(row.values as unknown[])))
      return values
    })
    const text = everything.filter((value) => typeof value === 'string') as string[]

    assert.isAbove(text.length, 0)
    assert.isFalse(
      text.some((value) => / B$/.test(value) || value === userB.fullName || value === userB.email)
    )
    assert.deepEqual(
      rowsOf(workbook, 'Contas').map((row) => row[0]),
      ['PicPay A', 'Segunda de A']
    )
    assert.lengthOf(rowsOf(workbook, 'Lançamentos'), 4)
    assert.includeMembers(
      rowsOf(workbook, 'Lançamentos').map((row) => row[5] as string),
      ['Par de A', userA.fullName as string]
    )
    assert.lengthOf(rowsOf(workbook, 'Fechamentos'), 1)
    assert.lengthOf(rowsOf(workbook, 'Cômodos'), 1)
    assert.lengthOf(rowsOf(workbook, 'Orçamentos'), 1)

    // E o inverso: B só enxerga o que é dele.
    const responseB = await client.get('/exportar').loginAs(userB)
    const workbookB = await openWorkbook(responseB.body())
    assert.deepEqual(
      rowsOf(workbookB, 'Contas').map((row) => row[0]),
      ['PicPay B']
    )
    assert.lengthOf(rowsOf(workbookB, 'Lançamentos'), 3)
  })

  test('mês reaberto não entra nos fechamentos; conta arquivada entra como arquivada', async ({
    client,
    assert,
  }) => {
    const user = await createUser()
    const account = await createAccount(user, { name: 'Antiga', archivedAt: DateTime.now() })
    await closeMonth(account, user, '2026-01', true)
    await closeMonth(account, user, '2026-02')
    assert.lengthOf(await MonthlyClosure.query(), 2)

    const response = await client.get('/exportar').loginAs(user)
    const workbook = await openWorkbook(response.body())

    assert.deepEqual(rowsOf(workbook, 'Contas'), [['Antiga', undefined, 0, 'Sim']])
    const closures = rowsOf(workbook, 'Fechamentos')
    assert.lengthOf(closures, 1)
    assert.equal((closures[0][1] as Date).toISOString(), '2026-02-01T00:00:00.000Z')
  })
})
