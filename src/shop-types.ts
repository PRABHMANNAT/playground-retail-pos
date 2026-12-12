export interface PricePair {
  price: number
  box: number
}

export interface Product extends PricePair {
  name: string
  sku: string
  origin: string
  shape: string
  pack: number
  stock: number[]
  barcode: string
  type: 'Cigars' | 'Accessories'
  min: number
}

export interface Register {
  card: number
  cash: number
  bank: number
  drawer: number
  closed: boolean
}

type Tender = 'Card' | 'Cash'

interface Sale {
  id: string
  site: number
  method: Tender
  total: number
  time: number
  lines: { sku: string; name: string; qty: number; amount: number }[]
}

interface Order {
  id: string
  site: number
  sku: string
  qty: number
  status: 'Reserved' | 'Dispatched' | 'Refunded'
  total: number
}

interface Transfer {
  id: string
  from: number
  to: number
  sku: string
  qty: number
  status: 'In transit' | 'Received'
}

interface PriceDraft extends PricePair {
  sku: string
  pack: number
  shape: string
}

export type EventKind =
  | 'Online'
  | 'Transfer'
  | 'Stocktake'
  | 'Register'
  | 'Pricing'
  | 'Sync'
  | 'Checklist'

export interface ShopState {
  version: string
  day: number
  items: Product[]
  registers: Register[]
  web: number
  sales: Sale[]
  orders: Order[]
  transfers: Transfer[]
  checks: boolean[][]
  drafts: PriceDraft[]
  issues: (string | null)[]
  events: { time: number; kind: EventKind; text: string }[]
}

export interface PriceAdjustment {
  amount: number
  unit: 'percent' | 'aud'
  target: 'both' | 'singles' | 'boxes'
}

type StockSelection = { site: number; sku: string; qty: number }

export type ShopAction =
  | { type: 'reset' }
  | ({ type: 'send'; to: number } & StockSelection)
  | { type: 'receive'; id: string }
  | ({ type: 'count'; note?: string } & StockSelection)
  | ({ type: 'adjustPrices'; skus: string[] } & PriceAdjustment)
  | ({ type: 'stage' } & Omit<PriceDraft, 'shape'> & { shape?: string })
  | { type: 'publish'; sku: string; checked: boolean }
  | { type: 'discard'; sku: string }
  | { type: 'sale'; site: number; method: Tender; lines: { sku: string; qty: number; box: boolean }[] }
  | ({ type: 'order' } & StockSelection)
  | { type: 'ship' | 'cancel'; id: string }
  | { type: 'settle'; site: number; bank: number; drawer: number; note?: string }
  | { type: 'retry'; index: number }
  | { type: 'task'; site: number; index: number }

export type VersionedAction = ShopAction & { version: string }

export type ShopResult = ShopState | { error: string; state?: ShopState }
