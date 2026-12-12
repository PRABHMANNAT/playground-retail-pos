import {
  stores,
  reserved,
  free,
  money,
  price,
  units,
  variance,
  services,
  tasks,
  packCode,
  adjustPrices,
} from './src/model.ts'
import type { EventKind, ShopAction, ShopState } from './src/shop-types.ts'

type SeedProduct = [
  name: string,
  sku: string,
  origin: string,
  shape: string,
  pack: number,
  price: number,
  box: number,
  stock: number[],
]

const products: SeedProduct[] = [
  ['Montecristo No. 2', 'MON-002', 'Cuba', 'Torpedo', 25, 8200, 195000, [4, 68, 35]],
  ['Cohiba Robustos', 'COH-ROB', 'Cuba', 'Robusto', 25, 14600, 349000, [65, 3, 48]],
  ['Partagás Serie D No. 4', 'PAR-D04', 'Cuba', 'Robusto', 25, 7300, 175000, [82, 51, 7]],
  ['Romeo y Julieta No. 2', 'RYJ-002', 'Cuba', 'Petit corona', 25, 4800, 115000, [107, 83, 65]],
  ['Hoyo de Monterrey Epicure 2', 'HOY-E02', 'Cuba', 'Robusto', 25, 7900, 189000, [66, 46, 52]],
  ['Bolívar Belicosos Finos', 'BOL-BEL', 'Cuba', 'Belicoso', 25, 8600, 205000, [45, 62, 31]],
  ['Padrón 2000 Maduro', 'PAD-200', 'Nicaragua', 'Robusto', 26, 5600, 139000, [59, 48, 81]],
  ['Davidoff Signature 2000', 'DAV-200', 'Dominican Republic', 'Corona', 20, 9200, 174000, [36, 0, 42]],
  ['Oliva Serie V Melanio', 'OLI-MEL', 'Nicaragua', 'Figurado', 10, 6600, 62500, [40, 24, 33]],
  [
    'Arturo Fuente Hemingway',
    'AF-HEM',
    'Dominican Republic',
    'Short story',
    25,
    5900,
    140000,
    [36, 54, 26],
  ],
  ['Boveda 69% Humidity Pack', 'BOV-069', 'USA', 'Humidification', 12, 1250, 13900, [128, 94, 68]],
  ['Cedar Travel Case', 'CED-TRV', 'Spain', 'Storage', 6, 8900, 50000, [15, 21, 13]],
  ['Xikar Double Guillotine', 'XIK-DBL', 'Germany', 'Cutter', 5, 7500, 35000, [19, 35, 21]],
  ['Crystal Ashtray', 'ASH-CRY', 'Italy', 'Tableware', 4, 11500, 42000, [17, 12, 10]],
]

export function seed(): ShopState {
  const now = Date.now()
  return {
    version: crypto.randomUUID(),
    day: now,
    items: products.map(([name, sku, origin, shape, pack, price, box, stock], i) => ({
      name,
      sku,
      origin,
      shape,
      pack,
      price,
      box,
      stock: [...stock],
      barcode: String(9300100000100 + i),
      type: i < 10 ? 'Cigars' : 'Accessories',
      min: i < 10 ? 10 : 8,
    })),
    registers: [
      [283500, 64200, 283500],
      [205000, 38800, 200200],
      [158500, 36300, 158500],
    ].map(([card, cash, bank]) => ({ card, cash, bank, drawer: cash, closed: false })),
    web: 146000,
    sales: [],
    orders: [
      { id: 'WEB-2841', site: 0, sku: 'MON-002', qty: 2, status: 'Reserved', total: 16400 },
      { id: 'WEB-2840', site: 2, sku: 'RYJ-002', qty: 4, status: 'Reserved', total: 19200 },
    ],
    transfers: [{ id: 'TR-1042', from: 0, to: 1, sku: 'DAV-200', qty: 20, status: 'In transit' }],
    checks: stores.map(() => tasks.map(() => false)),
    drafts: [],
    issues: [
      null,
      'HOY-E02 • website price is $76.00, catalogue price is $79.00',
      null,
      'WEB-2840 • receipt delivery timed out',
    ],
    events: [
      { time: now - 240000, kind: 'Online', text: 'WEB-2841 reserved 2 × MON-002 at Market City' },
      {
        time: now - 720000,
        kind: 'Transfer',
        text: 'TR-1042 sent 20 × DAV-200 from Market City to Bondi Junction',
      },
      {
        time: now - 1440000,
        kind: 'Stocktake',
        text: 'Strand Arcade counted 52 × HOY-E02. No variance.',
      },
      {
        time: now - 2700000,
        kind: 'Register',
        text: 'Bondi Junction • EFTPOS batch is short by $48.00',
      },
    ],
  }
}
function check(valid: unknown, message: string): asserts valid {
  if (!valid) throw new Error(message)
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 10000000
const location = (i: number) => Number.isInteger(i) && !!stores[i]
function note(text: unknown) {
  check(
    typeof text === 'string' && text.trim() && text.length <= 180,
    'Add a short reason for this change.',
  )
  return text.trim()
}
export function apply(previous: ShopState, a: ShopAction): ShopState {
  if (a.type === 'reset') return seed()
  const s = structuredClone(previous)
  const p = 'sku' in a ? s.items.find((item) => item.sku === a.sku) : undefined
  const r = 'site' in a ? s.registers[a.site] : undefined
  const log = (kind: EventKind, text: string) => s.events.unshift({ kind, text, time: Date.now() })
  const id = (prefix: string) => prefix + '-' + (3000 + s.events.length)
  const store = 'site' in a ? stores[a.site] : undefined
  switch (a.type) {
    case 'send': {
      check(p && location(a.site) && location(a.to) && a.site !== a.to, 'Choose two different stores.')
      check(
        positive(a.qty) && a.qty <= free(s, p, a.site),
        'Enter a whole quantity within available stock.',
      )
      const t: ShopState['transfers'][number] = {
        id: id('TR'),
        from: a.site,
        to: a.to,
        qty: a.qty,
        sku: p.sku,
        status: 'In transit',
      }
      p.stock[a.site] -= a.qty
      s.transfers.unshift(t)
      log('Transfer', t.id + ' sent ' + a.qty + ' × ' + p.sku + ' from ' + store + ' to ' + stores[a.to])
      break
    }
    case 'receive': {
      const t = s.transfers.find((t) => t.id === a.id)
      check(t?.status === 'In transit', 'This transfer is already complete.')
      const product = s.items.find((p) => p.sku === t.sku)
      check(product, 'Unknown product.')
      product.stock[t.to] += t.qty
      t.status = 'Received'
      log('Transfer', t.id + ' received ' + t.qty + ' × ' + t.sku + ' at ' + stores[t.to])
      break
    }
    case 'count': {
      check(p && location(a.site) && (positive(a.qty) || a.qty === 0), 'Enter a valid count.')
      check(
        a.qty >= reserved(s, p.sku, a.site),
        'Count is below the online reservation. Reassign or cancel the order first.',
      )
      const before = p.stock[a.site]
      const reason = before === a.qty ? 'Count confirmed' : note(a.note)
      p.stock[a.site] = a.qty
      log('Stocktake', store + ' • ' + p.sku + ' • ' + before + ' → ' + a.qty + ' units • ' + reason)
      break
    }
    case 'adjustPrices': {
      check(
        Array.isArray(a.skus) && a.skus.length > 0 && a.skus.length <= s.items.length,
        'Select products.',
      )
      check(
        ['percent', 'aud'].includes(a.unit) && ['both', 'singles', 'boxes'].includes(a.target),
        'Invalid price adjustment.',
      )
      check(positive(Math.abs(a.amount)), 'Enter a valid adjustment.')
      for (const sku of a.skus) {
        const product = s.items.find((item) => item.sku === sku)
        check(product, 'Unknown product.')
        check(!s.drafts.some((draft) => draft.sku === sku), 'Review the existing change first.')
        const next = adjustPrices(product, a)
        check(positive(next.price) && positive(next.box), 'Prices must be between $0.01 and $100,000.')
        check(
          next.price !== product.price || next.box !== product.box,
          'Adjustment rounds to zero for ' + sku,
        )
        s.drafts.push({ sku, ...next, pack: product.pack, shape: product.shape })
        log(
          'Pricing',
          sku +
            ' staged • single ' +
            money(product.price) +
            ' → ' +
            money(next.price) +
            ' • box ' +
            money(product.box) +
            ' → ' +
            money(next.box),
        )
      }
      break
    }
    case 'stage': {
      check(
        p && positive(a.price) && positive(a.box) && positive(a.pack) && a.pack <= 1000,
        'Check both prices and the pack size.',
      )
      check(!s.drafts.some((d) => d.sku === p.sku), 'Review the existing change first.')
      const shape = typeof a.shape === 'string' ? a.shape.trim() : p.shape
      check(shape.length > 0 && shape.length <= 48, 'Enter a classification.')
      check(
        a.price !== p.price || a.pack !== p.pack || a.box !== p.box || shape !== p.shape,
        'Change at least one field.',
      )
      s.drafts.push({ sku: p.sku, price: a.price, box: a.box, pack: a.pack, shape })
      log(
        'Pricing',
        p.sku +
          ' staged for review • ' +
          money(a.price) +
          ' each, ' +
          money(a.box) +
          ' per box of ' +
          a.pack,
      )
      break
    }
    case 'publish':
    case 'discard': {
      const draft = s.drafts.find((d) => d.sku === a.sku)
      check(p && draft, 'Change missing.')
      if (a.type === 'publish') {
        check(a.checked === true, 'Verify the price and pack conversion first.')
        const before = packCode(p) + ' • ' + p.shape + ' • ' + money(p.price) + ' / ' + money(p.box)
        Object.assign(p, draft)
        if (p.sku === 'HOY-E02') s.issues[1] = null
        log(
          'Pricing',
          before +
            ' → ' +
            packCode(p) +
            ' • ' +
            p.shape +
            ' • ' +
            money(p.price) +
            ' / ' +
            money(p.box) +
            ' published to POS, Cin7 and web preview',
        )
      } else log('Pricing', p.sku + ' draft discarded')
      s.drafts = s.drafts.filter((d) => d.sku !== a.sku)
      break
    }
    case 'sale': {
      check(location(a.site) && r && !r.closed, 'Register closed. Choose another store.')
      check(
        Array.isArray(a.lines) && a.lines.length > 0 && ['Card', 'Cash'].includes(a.method),
        'Choose products and a tender.',
      )
      let total = 0
      const lines = a.lines.map((line) => {
        const item = s.items.find((product) => product.sku === line.sku)
        check(item && positive(line.qty) && typeof line.box === 'boolean', 'Check the cart.')
        const qty = units(item, line.box) * line.qty
        check(qty <= free(s, item, a.site), 'Insufficient available units for ' + item.name)
        item.stock[a.site] -= qty
        const amount = price(item, line.box) * line.qty
        total += amount
        return { sku: line.box ? packCode(item) : item.sku, name: item.name, qty: line.qty, amount }
      })
      const sale = { id: id('POS'), site: a.site, method: a.method, total, lines, time: Date.now() }
      s.sales.unshift(sale)
      if (a.method === 'Card') {
        r.card += total
        r.bank += total
      } else {
        r.cash += total
        r.drawer += total
      }
      log(
        'Register',
        sale.id +
          ' • ' +
          store +
          ' • ' +
          money(total) +
          ' ' +
          a.method +
          ' • ' +
          lines.map((l) => l.qty + ' × ' + l.sku).join(', '),
      )
      break
    }
    case 'order': {
      check(
        p && location(a.site) && positive(a.qty) && a.qty <= free(s, p, a.site),
        'Choose a store with enough free units.',
      )
      const order: ShopState['orders'][number] = {
        id: id('WEB'),
        site: a.site,
        sku: p.sku,
        qty: a.qty,
        status: 'Reserved',
        total: a.qty * (p.sku === 'HOY-E02' && s.issues[1] ? 7600 : p.price),
      }
      s.orders.unshift(order)
      s.web += order.total
      log('Online', order.id + ' reserved ' + order.qty + ' × ' + p.sku + ' at ' + store)
      break
    }
    case 'ship':
    case 'cancel': {
      const o = s.orders.find((o) => o.id === a.id)
      check(o?.status === 'Reserved', 'Order already processed.')
      if (a.type === 'ship') {
        const product = s.items.find((p) => p.sku === o.sku)
        check(product, 'Unknown product.')
        product.stock[o.site] -= o.qty
        o.status = 'Dispatched'
      } else {
        s.web -= o.total
        o.status = 'Refunded'
      }
      log('Online', o.id + ' • ' + o.status + ' • ' + o.qty + ' × ' + o.sku + ' • ' + stores[o.site])
      break
    }
    case 'settle': {
      check(location(a.site) && r && !r.closed, 'Register closed.')
      check(
        [a.bank, a.drawer].every((n) => positive(n) || n === 0),
        'Enter valid amounts.',
      )
      const changed = r.bank !== a.bank || r.drawer !== a.drawer
      const reason = changed ? note(a.note) : 'Totals checked'
      const old = variance(r)
      r.bank = a.bank
      r.drawer = a.drawer
      r.closed = r.bank === r.card && r.drawer === r.cash
      log(
        'Register',
        store +
          ' • ' +
          (r.closed ? 'Settled' : 'Under review') +
          ' • variance ' +
          money(old) +
          ' → ' +
          money(variance(r)) +
          ' • ' +
          reason,
      )
      break
    }
    case 'retry':
      check(Number.isInteger(a.index) && s.issues[a.index], 'Already synced.')
      log('Sync', services[a.index] + ' • ' + s.issues[a.index] + ' • resolved in preview')
      s.issues[a.index] = null
      break
    case 'task':
      check(location(a.site) && Number.isInteger(a.index) && tasks[a.index], 'Choose a checklist item.')
      s.checks[a.site][a.index] = !s.checks[a.site][a.index]
      log(
        'Checklist',
        store + ' • ' + tasks[a.index][0] + (s.checks[a.site][a.index] ? ' completed' : ' reopened'),
      )
      break
    default:
      throw new Error('Unknown action.')
  }
  s.version = crypto.randomUUID()
  return s
}
