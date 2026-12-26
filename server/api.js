// Runs the files in /api outside a serverless host, in development and on any Node server.
// The request and response shapes match Vercel's, so the same files work there too.
import coach from '../api/coach.js'
import outline from '../api/outline.js'
import pages from '../api/pages.js'
import past from '../api/past.js'
import questions from '../api/questions.js'
import style from '../api/style.js'
import teach from '../api/teach.js'
import transcribe from '../api/transcribe.js'

const ROUTES = { coach, outline, pages, past, questions, style, teach, transcribe }
const MAX_BODY = 4_400_000

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 })
    chunks.push(chunk)
  }
  return size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined
}

export async function handleApi(req, res) {
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (body) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(body))
    return res
  }
  const name = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\//, '')
  if (!Object.hasOwn(ROUTES, name)) return res.status(404).json({ error: 'Not found.' })
  try {
    req.body = await readJson(req)
  } catch (err) {
    res.setHeader('Connection', 'close')
    return err.status === 413
      ? res.status(413).json({ error: 'That upload is too large.' })
      : res.status(400).json({ error: 'That request was not valid.' })
  }
  return ROUTES[name](req, res)
}
