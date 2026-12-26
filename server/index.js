// Production server for any Node host: serves the built app and the API.
// Run "npm run build" first, then "npm start".
import { createReadStream, existsSync, statSync } from 'node:fs'
import http from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import './env.js'
import { handleApi } from './api.js'

const DIST = resolve(fileURLToPath(new URL('../dist', import.meta.url)))
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm',
}

function serveFile(req, res) {
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname) } catch { path = '/' }
  let file = resolve(join(DIST, path))
  const inside = file === DIST || file.startsWith(DIST + sep)
  if (!inside || !existsSync(file) || !statSync(file).isFile()) file = join(DIST, 'index.html')
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
  createReadStream(file).on('error', () => { res.statusCode = 500; res.end('Run "npm run build" first.') }).pipe(res)
}

const port = Number(process.env.PORT || 3000)
http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  if (req.url.startsWith('/api/')) return void handleApi(req, res)
  serveFile(req, res)
}).listen(port, () => console.log(`Reteach is running on http://localhost:${port}`))
