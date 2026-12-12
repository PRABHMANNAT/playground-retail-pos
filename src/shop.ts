import { update } from 'idb-keyval'
import { apply, seed } from '../operations.ts'
import type { ShopResult, ShopState, VersionedAction } from './shop-types.ts'

async function browserShop(action?: VersionedAction): Promise<ShopResult> {
  let result: ShopResult | undefined
  // Read, validate the version and commit in one IndexedDB transaction across tabs.
  await update<ShopState>('sydney-cigar-house:shift:v1', (saved) => {
    const current = saved ?? seed()
    if (action && action.version !== current.version) {
      result = {
        error: 'The store changed in another tab. Review the latest totals and retry.',
        state: current,
      }
      return current
    }
    try {
      result = action ? apply(current, action) : current
      return result
    } catch (error) {
      result = { error: error instanceof Error ? error.message : 'Could not update the shop.' }
      return current
    }
  })
  if (!result) throw new Error('Could not access the browser ledger.')
  return result
}

async function serverShop(action?: VersionedAction): Promise<ShopResult> {
  const response = await fetch(
    '/api/shop',
    action && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action),
    },
  )
  const data: ShopResult = await response.json()
  if (!response.ok && !('error' in data)) throw new Error('Could not access the shop.')
  return data
}

export const shop = process.env.NEXT_PUBLIC_SHOP_STORAGE === 'browser' ? browserShop : serverShop
