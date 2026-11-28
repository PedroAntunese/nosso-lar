import { test } from '@japa/runner'
import {
  buildExportSheets,
  centsToReais,
  exportFileName,
  investedCents,
  MONEY_FORMAT,
  SHEET_NAMES,
  toSheetDate,
  toSheetDateTime,
  type ExportData,
} from '#services/export_rows'

const empty: ExportData = {
  accounts: [],
  entries: [],
  closures: [],
  goal: null,
  items: [],
  quotes: [],
}

function sheetNamed(data: ExportData, name: string) {
  return buildExportSheets(data).find((sheet) => sheet.name === name)!
}

test.group('export_rows | conversões', () => {
  test('centavos viram reais com 2 casas, só na saída', ({ assert }) => {
    assert.equal(centsToReais(123_456), 1234.56)
    assert.equal(centsToReais(5), 0.05)
    assert.equal(centsToReais(0), 0)
    assert.equal(centsToReais(-5), -0.05)
    assert.equal(centsToReais(199_999_999), 1_999_999.99)
  })

  test('rejeita centavos que não sejam inteiros', ({ assert }) => {
    assert.throws(() => centsToReais(10.5))
    assert.throws(() => centsToReais(Number.NaN))
  })

  test('data vira data da planilha à meia-noite UTC, sem mudar de dia', ({ assert }) => {
    assert.equal(toSheetDate('2026-03-10').toISOString(), '2026-03-10T00:00:00.000Z')
    assert.equal(toSheetDate('2026-12-31').toISOString(), '2026-12-31T00:00:00.000Z')
    assert.throws(() => toSheetDate('10/03/2026'))
  })

  test('data e hora mantêm o horário de parede', ({ assert }) => {
    assert.equal(toSheetDateTime('2026-11-03T12:30:15').toISOString(), '2026-11-03T12:30:15.000Z')
    assert.equal(toSheetDateTime('2026-11-03T12:30').toISOString(), '2026-11-03T12:30:00.000Z')
    assert.throws(() => toSheetDateTime('2026-11-03'))
  })

  test('nome do arquivo leva a data', ({ assert }) => {
    assert.equal(exportFileName('2026-11-28'), 'nosso-lar-2026-11-28.xlsx')
  })
})

test.group('export_rows | abas', () => {
  test('sempre devolve as seis abas, na ordem, mesmo sem dados', ({ assert }) => {
    const sheets = buildExportSheets(empty)
    assert.deepEqual(
      sheets.map((sheet) => sheet.name),
      [...SHEET_NAMES]
    )
    for (const sheet of sheets) assert.lengthOf(sheet.rows, 0)
  })

  test('cada linha tem uma célula por coluna', ({ assert }) => {
    const data: ExportData = {
      accounts: [{ name: 'PicPay', institution: null, balanceCents: 10_00, archived: false }],
      entries: [
        {
          occurredOn: '2026-03-10',
          accountName: 'PicPay',
          type: 'deposit',
          amountCents: 10_00,
          note: null,
          authorName: 'Ana',
        },
      ],
      closures: [
        {
          accountName: 'PicPay',
          month: '2026-03',
          openingBalanceCents: 0,
          depositsCents: 10_00,
          yieldsCents: 0,
          withdrawalsCents: 0,
          expectedBalanceCents: 10_00,
          reportedBalanceCents: 10_00,
          differenceCents: 0,
          closedByName: 'Ana',
          closedAt: '2026-04-02T09:00:00',
        },
      ],
      goal: {
        targetCents: 100_00,
        mode: 'by_date',
        targetMonth: '2027-06',
        monthlyAmountCents: null,
      },
      items: [
        {
          roomName: 'Sala',
          name: 'Sofá',
          kind: 'product',
          priority: 'high',
          purchased: false,
          amountCents: 3_000_00,
          url: 'https://loja.example/sofa',
        },
      ],
      quotes: [
        {
          roomName: 'Sala',
          itemName: 'Sofá',
          supplier: 'Loja A',
          amountCents: 2_900_00,
          url: null,
        },
      ],
    }
    for (const sheet of buildExportSheets(data)) {
      assert.lengthOf(sheet.rows, 1, sheet.name)
      assert.lengthOf(sheet.rows[0], sheet.columns.length, sheet.name)
    }
  })

  test('Contas: saldo em reais com formato de moeda; arquivada vira Sim/Não', ({ assert }) => {
    const sheet = sheetNamed(
      {
        ...empty,
        accounts: [
          { name: 'PicPay', institution: 'PicPay S.A.', balanceCents: 1_234_56, archived: false },
          { name: 'Antiga', institution: null, balanceCents: 0, archived: true },
        ],
      },
      'Contas'
    )
    assert.deepEqual(
      sheet.columns.map((c) => c.header),
      ['Nome', 'Instituição', 'Saldo atual', 'Arquivada']
    )
    assert.deepEqual(sheet.rows[0], [
      { value: 'PicPay' },
      { value: 'PicPay S.A.' },
      { value: 1234.56, format: MONEY_FORMAT },
      { value: 'Não' },
    ])
    assert.equal(sheet.rows[1][1].value, null)
    assert.equal(sheet.rows[1][3].value, 'Sim')
  })

  test('Lançamentos: tipo em português, valor positivo e data como data', ({ assert }) => {
    const sheet = sheetNamed(
      {
        ...empty,
        entries: [
          {
            occurredOn: '2026-03-10',
            accountName: 'PicPay',
            type: 'withdrawal',
            amountCents: 50_00,
            note: 'Entrada do sofá',
            authorName: 'Ana',
          },
          {
            occurredOn: '2026-03-11',
            accountName: 'PicPay',
            type: 'yield',
            amountCents: 1_05,
            note: null,
            authorName: 'Bia',
          },
        ],
      },
      'Lançamentos'
    )
    assert.deepEqual(
      sheet.columns.map((c) => c.header),
      ['Data', 'Conta', 'Tipo', 'Valor', 'Observação', 'Quem lançou']
    )
    const [date, account, type, value, note, author] = sheet.rows[0]
    assert.instanceOf(date.value, Date)
    assert.equal((date.value as Date).toISOString(), '2026-03-10T00:00:00.000Z')
    assert.equal(account.value, 'PicPay')
    assert.equal(type.value, 'Saque')
    assert.equal(value.value, 50)
    assert.equal(value.format, MONEY_FORMAT)
    assert.equal(note.value, 'Entrada do sofá')
    assert.equal(author.value, 'Ana')
    assert.equal(sheet.rows[1][2].value, 'Rendimento')
    assert.equal(sheet.rows[1][3].value, 1.05)
  })

  test('Fechamentos: mês e fechado em como datas, valores em reais', ({ assert }) => {
    const sheet = sheetNamed(
      {
        ...empty,
        closures: [
          {
            accountName: 'PicPay',
            month: '2026-03',
            openingBalanceCents: 100_00,
            depositsCents: 50_00,
            yieldsCents: 2_50,
            withdrawalsCents: 10_00,
            expectedBalanceCents: 142_50,
            reportedBalanceCents: 142_47,
            differenceCents: -3,
            closedByName: 'Ana',
            closedAt: '2026-04-02T09:30:00',
          },
        ],
      },
      'Fechamentos'
    )
    assert.deepEqual(
      sheet.columns.map((c) => c.header),
      [
        'Conta',
        'Mês',
        'Saldo inicial',
        'Aportes',
        'Rendimentos',
        'Saques',
        'Esperado',
        'Informado',
        'Diferença',
        'Fechado por',
        'Fechado em',
      ]
    )
    const row = sheet.rows[0]
    assert.equal((row[1].value as Date).toISOString(), '2026-03-01T00:00:00.000Z')
    assert.deepEqual(
      row.slice(2, 9).map((cell) => cell.value),
      [100, 50, 2.5, 10, 142.5, 142.47, -0.03]
    )
    assert.equal(row[9].value, 'Ana')
    assert.equal((row[10].value as Date).toISOString(), '2026-04-02T09:30:00.000Z')
  })

  test('Meta por data-alvo: data na coluna mista, já investido só das contas ativas', ({
    assert,
  }) => {
    const accounts = [
      { name: 'A', institution: null, balanceCents: 300_00, archived: false },
      { name: 'B', institution: null, balanceCents: 200_00, archived: false },
      { name: 'C', institution: null, balanceCents: 999_00, archived: true },
    ]
    assert.equal(investedCents(accounts), 500_00)

    const sheet = sheetNamed(
      {
        ...empty,
        accounts,
        goal: {
          targetCents: 1_000_00,
          mode: 'by_date',
          targetMonth: '2027-06',
          monthlyAmountCents: null,
        },
      },
      'Meta'
    )
    assert.deepEqual(
      sheet.columns.map((c) => c.header),
      ['Valor da meta', 'Modo', 'Data-alvo ou valor mensal', 'Já investido', 'Falta']
    )
    const row = sheet.rows[0]
    assert.equal(row[0].value, 1000)
    assert.equal(row[1].value, 'Por data-alvo')
    assert.equal((row[2].value as Date).toISOString(), '2027-06-01T00:00:00.000Z')
    assert.equal(row[3].value, 500)
    assert.equal(row[4].value, 500)
  })

  test('Meta por valor mensal: valor em reais; meta atingida não tem falta negativa', ({
    assert,
  }) => {
    const sheet = sheetNamed(
      {
        ...empty,
        accounts: [{ name: 'A', institution: null, balanceCents: 1_500_00, archived: false }],
        goal: {
          targetCents: 1_000_00,
          mode: 'by_monthly_amount',
          targetMonth: null,
          monthlyAmountCents: 250_00,
        },
      },
      'Meta'
    )
    const row = sheet.rows[0]
    assert.equal(row[1].value, 'Por valor mensal')
    assert.deepEqual(row[2], { value: 250, format: MONEY_FORMAT })
    assert.equal(row[4].value, 0)
  })

  test('Cômodos e Orçamentos: rótulos em português e valor opcional vazio', ({ assert }) => {
    const data: ExportData = {
      ...empty,
      items: [
        {
          roomName: 'Sala',
          name: 'Sofá',
          kind: 'product',
          priority: 'high',
          purchased: true,
          amountCents: 3_000_00,
          url: 'https://loja.example/sofa',
        },
        {
          roomName: 'Sala',
          name: 'Pintura',
          kind: 'service',
          priority: 'low',
          purchased: false,
          amountCents: null,
          url: null,
        },
      ],
      quotes: [
        {
          roomName: 'Sala',
          itemName: 'Sofá',
          supplier: 'Loja A',
          amountCents: 2_900_90,
          url: 'https://loja.example/a',
        },
      ],
    }
    const rooms = sheetNamed(data, 'Cômodos')
    assert.deepEqual(
      rooms.columns.map((c) => c.header),
      ['Cômodo', 'Item', 'Tipo', 'Prioridade', 'Status', 'Valor', 'Link']
    )
    assert.deepEqual(
      rooms.rows[0].map((cell) => cell.value),
      ['Sala', 'Sofá', 'Produto', 'Alta', 'Comprado', 3000, 'https://loja.example/sofa']
    )
    assert.deepEqual(
      rooms.rows[1].map((cell) => cell.value),
      ['Sala', 'Pintura', 'Serviço', 'Baixa', 'Pendente', null, null]
    )

    const quotes = sheetNamed(data, 'Orçamentos')
    assert.deepEqual(
      quotes.columns.map((c) => c.header),
      ['Cômodo', 'Item', 'Fornecedor', 'Valor', 'Link']
    )
    assert.deepEqual(
      quotes.rows[0].map((cell) => cell.value),
      ['Sala', 'Sofá', 'Loja A', 2900.9, 'https://loja.example/a']
    )
  })
})
