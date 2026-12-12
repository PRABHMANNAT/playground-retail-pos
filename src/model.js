export const stores = ['Market City', 'Bondi Junction', 'Strand Arcade']
export const money = (cents) =>
  (cents / 100).toLocaleString('en-AU', { style: 'currency', currency: 'AUD' })
export const sum = (values) => values.reduce((total, value) => total + value, 0)
export const dateLabel = (ms) =>
  new Date(ms).toLocaleDateString('en-AU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Australia/Sydney',
  })
export const clock = (ms) =>
  new Date(ms).toLocaleTimeString('en-AU', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Australia/Sydney',
  })
export const packCode = (p) => p.sku + '-B' + p.pack
export const reserved = (state, sku, site) =>
  sum(
    state.orders
      .filter((o) => o.sku === sku && o.site === site && o.status === 'Reserved')
      .map((o) => o.qty),
  )
export const free = (state, p, i) => p.stock[i] - reserved(state, p.sku, i)
export const registerTotal = (r) => r.card + r.cash
export const variance = (r) => r.bank + r.drawer - registerTotal(r)
export const saleTotal = (s) => sum(s.registers.map(registerTotal)) + s.web
export const price = (p, box) => (box ? p.box : p.price)
// A signed amount is in basis points for percentages or cents for fixed adjustments.
export function adjustPrices(product, { amount, unit, target }) {
  const adjust = (value) =>
    unit === 'percent' ? Math.round((value * (10000 + amount)) / 10000) : value + amount
  return {
    price: target === 'boxes' ? product.price : adjust(product.price),
    box: target === 'singles' ? product.box : adjust(product.box),
  }
}
export const units = (p, box) => (box ? p.pack : 1)
export const matches = (p, q) =>
  [p.name, p.sku, packCode(p), p.type, p.origin, p.shape, p.barcode]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase())
export const tasks = [
  [
    'Opening float counted',
    'Count the till before the first sale. Record any difference with the duty manager.',
  ],
  [
    'Online orders reviewed',
    'Pick reserved units from the assigned store. Match the SKU and quantity before dispatch.',
  ],
  [
    'Transfers checked',
    'Verify the packing slip at the receiving store. Receive only after checking the actual units.',
  ],
  [
    'Register totals reviewed',
    'Compare EFTPOS batches and counted cash against the register before closing.',
  ],
]
export const services = ['Cin7 inventory', 'Online store', 'EFTPOS payments', 'Receipt email']
