import { createClient } from '@supabase/supabase-js'
import { SAMPLE_COURSE, SAMPLE_TOPICS } from '../../shared/sample.js'
import { AppError, aiReady } from './claude.js'
import { squash } from './text.js'

// Counts live in memory. That is enough for one server. On serverless hosting each
// copy counts separately, so the spending limit in the Claude Console is the real cap.
const WINDOW_MS = 10 * 60_000
// Generous, because a whole campus can share one address and a 500 page book needs about 300.
const maxPerWindow = () => Number(process.env.MAX_PER_ADDRESS || 1500)
const hits = new Map()
let day = ''
let usedToday = 0

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (forwarded && (process.env.VERCEL || process.env.TRUST_PROXY === '1')) return String(forwarded).split(',').at(-1).trim()
  return req.socket?.remoteAddress ?? 'unknown'
}

function checkIpLimit(ip) {
  const now = Date.now()
  if (hits.size > 5000) for (const [key, h] of hits) if (now - h.start > WINDOW_MS) hits.delete(key)
  const entry = hits.get(ip)
  if (!entry || now - entry.start > WINDOW_MS) return void hits.set(ip, { start: now, count: 1 })
  if (++entry.count > maxPerWindow()) throw Object.assign(new AppError(429, 'That’s a lot of requests in a short time. Please wait a few minutes.'), { busy: true })
}

function takeDailyAllowance() {
  const today = new Date().toISOString().slice(0, 10)
  if (day !== today) { day = today; usedToday = 0 }
  if (usedToday >= Number(process.env.DAILY_AI_LIMIT || 1500)) throw new AppError(503, 'Today’s AI allowance is used up. It resets at midnight UTC.', 'ai_unavailable')
  usedToday++
}

// Guests may only send text that comes from the sample course.
const SAMPLE_TEXT = squash([
  SAMPLE_COURSE.materials.map((m) => m.text).join('\n'),
  ...SAMPLE_TOPICS.map((t) => t.sourceText),
  SAMPLE_COURSE.pastQuestions,
].join('\n'))
const isSample = (texts) => texts.length > 0 && texts.every((t) => squash(t).length >= 10 && SAMPLE_TEXT.includes(squash(t)))

async function isSignedIn(req) {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!token) return false
  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.auth.getUser(token)
  return !error && Boolean(data.user)
}

// Wraps every AI route with the same checks.
//   input:    zod schema for the request body
//   material: the study texts in the request. Guests may only use the sample course's.
//   run:      makes the AI call
//   prepared: ready-made reply for the sample course when live AI is not available
export function route({ input, material, run, prepared }) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new AppError(405, 'Use POST.')
      }
      const parsed = input.safeParse(req.body)
      if (!parsed.success) {
        console.error('bad request:', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
        throw new AppError(400, 'Some of that request was missing or too long.')
      }
      const body = parsed.data
      checkIpLimit(clientIp(req))

      const sample = isSample(material(body))
      const accountsOn = Boolean(process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_PUBLISHABLE_KEY)
      if (!sample && accountsOn && !(await isSignedIn(req))) throw new AppError(401, 'Please log in to use your own notes.')

      const usePrepared = () => (sample && prepared ? prepared(body) : null)
      if (!aiReady()) {
        const ready = usePrepared()
        if (ready) return res.status(200).json({ ...ready, origin: 'prepared' })
        throw new AppError(503, 'This part needs live AI, which is not switched on yet. Study sessions in the sample course work now.', 'ai_unavailable')
      }
      try {
        takeDailyAllowance()
        return res.status(200).json({ ...(await run(body)), origin: 'ai' })
      } catch (err) {
        const ready = err.code === 'ai_unavailable' ? usePrepared() : null
        if (ready) return res.status(200).json({ ...ready, origin: 'prepared' })
        throw err
      }
    } catch (err) {
      if (!(err instanceof AppError)) console.error('unexpected:', err)
      const known = err instanceof AppError
      return res.status(known ? err.status : 500).json({ error: known ? err.message : 'Something went wrong on our side. Please try again.', busy: err.busy, unusable: err.unusable })
    }
  }
}
