import { update } from 'idb-keyval'
import { apply, seed } from '../operations.js'

async function browserShop(action) {
  let result
  // Read, validate the version and commit in one IndexedDB transaction across tabs.
  await update('sydney-cigar-house:shift:v1', (saved) => {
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
      result = { error: error.message }
      return current
    }
  })
  return result
}

async function serverShop(action) {
  const response = await fetch('/api/shop', action && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  })
  const data = await response.json()
  if (!response.ok && !data.error) throw new Error('Could not access the shop.')
  return data
}

export const shop = process.env.NEXT_PUBLIC_SHOP_STORAGE === 'browser' ? browserShop : serverShop
