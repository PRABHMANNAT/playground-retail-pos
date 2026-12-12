import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, seed } from './operations.js'
import { free, variance, saleTotal } from './src/model.js'

test('stock cannot be sold twice or transferred while reserved', () => {
  const s = seed()
  const item = s.items[0]
  assert.equal(free(s, item, 0), 2)
  const line = { sku: item.sku, qty: 2, box: false }
  assert.throws(
    () => apply(s, { type: 'sale', site: 0, method: 'Cash', lines: [line, line] }),
    /Insufficient/,
  )
  assert.equal(item.stock[0], 4)
  assert.throws(() => apply(s, { type: 'send', site: 0, to: 1, sku: item.sku, qty: 3 }), /available/)
  assert.throws(() => apply(s, { type: 'count', site: 0, sku: item.sku, qty: 1, note: 'test' }), /below/)
  const shipped = apply(s, { type: 'ship', id: 'WEB-2841' })
  assert.equal(shipped.items[0].stock[0], 2)
  assert.equal(free(shipped, shipped.items[0], 0), 2)
  assert.throws(() => apply(shipped, { type: 'ship', id: 'WEB-2841' }), /already/)
})

test('dispatch subtracts once and receipt adds once', () => {
  const sent = apply(seed(), { type: 'send', site: 1, to: 0, sku: 'MON-002', qty: 15 })
  assert.deepEqual(sent.items[0].stock, [4, 53, 35])
  const receive = { type: 'receive', id: sent.transfers[0].id }
  const received = apply(sent, receive)
  assert.deepEqual(received.items[0].stock, [19, 53, 35])
  assert.throws(() => apply(received, receive), /already/)
})

test('staged pricing affects sales only after review, and boxes consume singles', () => {
  const s = seed()
  const sku = 'RYJ-002'
  const staged = apply(s, { type: 'stage', sku, price: 5400, pack: 10, box: 51000 })
  assert.equal(staged.items[3].pack, 25)
  assert.throws(() => apply(staged, { type: 'publish', sku }), /Verify/)
  const next = apply(staged, { type: 'publish', sku, checked: true })
  const sold = apply(next, {
    type: 'sale',
    site: 1,
    method: 'Card',
    lines: [{ sku, qty: 2, box: true }],
  })
  assert.equal(sold.items[3].stock[1], s.items[3].stock[1] - 20)
  assert.equal(saleTotal(sold) - saleTotal(s), 102000)
  assert.equal(variance(sold.registers[1]), -4800)
  assert.equal(sold.sales[0].lines[0].sku, 'RYJ-002-B10')
})

test('offsetting cash and card discrepancies cannot close a register', () => {
  const s = seed()
  const r = s.registers[1]
  const open = apply(s, {
    type: 'settle',
    site: 1,
    bank: r.bank,
    drawer: r.cash + 4800,
    note: 'Cash recount',
  })
  assert.equal(open.registers[1].closed, false)
  const closed = apply(open, {
    type: 'settle',
    site: 1,
    bank: r.card,
    drawer: r.cash,
    note: 'Corrected',
  })
  assert.equal(closed.registers[1].closed, true)
  assert.throws(() => apply(closed, { type: 'sale', site: 1 }), /closed/)
})
