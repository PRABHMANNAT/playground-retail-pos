import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { extname } from 'node:path'
import { apply, seed } from './operations.js'

mkdirSync('.data', { recursive: true })
const file = '.data/shop.json'
const save = (value) => {
  writeFileSync(file + '.tmp', JSON.stringify(value))
  renameSync(file + '.tmp', file)
}
let state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : seed()
save(state)
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
}
const server = createServer(async (req, res) => {
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/api/shop') {
      if (req.method === 'GET') return json(200, state)
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
        return json(400, { error: 'Invalid request.' })
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 32000) return json(413, { error: 'Request too large.' })
      }
      const action = JSON.parse(raw)
      if (action.version !== state.version)
        return json(409, {
          error: 'The store changed in another tab. Review the latest totals and retry.',
          state,
        })
      const updated = apply(state, action)
      save(updated)
      state = updated
      return json(200, state)
    }
    const asset = /^\/(assets\/)?[a-zA-Z0-9_.-]+\.(js|css|woff2|png)$/.test(path) ? path : '/index.html'
    const content = readFileSync('dist' + asset)
    res.writeHead(200, { 'Content-Type': mime[extname(asset)], 'Cache-Control': 'no-cache' })
    res.end(content)
  } catch (error) {
    if (error.code) return json(500, { error: 'Could not read or save local files.' })
    json(400, { error: error.message })
  }
})
server.listen(Number(process.env.PORT || 8000), '127.0.0.1', () =>
  console.log('Playground Retail running on port ' + server.address().port),
)
