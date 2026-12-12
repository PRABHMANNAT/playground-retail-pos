import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { apply, seed } from '../../../../operations.js'

export const runtime = 'nodejs'

const MAX_REQUEST_BYTES = 32_000
const browserStorage = process.env.NEXT_PUBLIC_SHOP_STORAGE === 'browser'
const directory = process.env.SHOP_DATA_DIR ?? '.data'
const ledger = join(directory, 'shop.json')
const temporaryLedger = join(directory, 'shop.json.tmp')

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

function save(state) {
  mkdirSync(directory, { recursive: true })
  writeFileSync(temporaryLedger, JSON.stringify(state))
  renameSync(temporaryLedger, ledger)
}

function readState() {
  try {
    return JSON.parse(readFileSync(ledger, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const state = seed()
    save(state)
    return state
  }
}

export function GET() {
  if (browserStorage) return json({ error: 'The demo ledger is stored in this browser.' }, 404)
  try {
    return json(readState())
  } catch {
    return json({ error: 'Could not read or save local files.' }, 500)
  }
}

export async function POST(request) {
  if (browserStorage) return json({ error: 'The demo ledger is stored in this browser.' }, 404)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Invalid request.' }, 400)
  }

  let raw = ''
  let bytes = 0
  try {
    if (request.body) {
      const reader = request.body.getReader()
      const decoder = new TextDecoder()
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        bytes += value.byteLength
        if (bytes > MAX_REQUEST_BYTES) {
          await reader.cancel()
          return json({ error: 'Request too large.' }, 413)
        }
        raw += decoder.decode(value, { stream: true })
      }
      raw += decoder.decode()
    }
  } catch {
    return json({ error: 'Could not read the request.' }, 400)
  }

  let action
  try {
    action = JSON.parse(raw)
  } catch {
    return json({ error: 'Invalid JSON.' }, 400)
  }
  if (!action || typeof action !== 'object' || Array.isArray(action)) {
    return json({ error: 'Invalid request.' }, 400)
  }

  // Read, check the version, and commit without yielding inside the local Node process.
  try {
    const current = readState()
    if (action.version !== current.version) {
      return json({
        error: 'The store changed in another tab. Review the latest totals and retry.',
        state: current,
      }, 409)
    }
    const updated = apply(current, action)
    save(updated)
    return json(updated)
  } catch (error) {
    if (error.code || error instanceof SyntaxError) {
      return json({ error: 'Could not read or save local files.' }, 500)
    }
    return json({ error: error.message }, 400)
  }
}
