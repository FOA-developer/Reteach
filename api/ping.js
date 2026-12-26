import Anthropic from '@anthropic-ai/sdk'
import { FAST_MODEL, getClaude } from './_lib/claude.js'

// Step 1 check: one tiny, fixed AI call. Takes no user input, and is POST only
// so crawlers and link previews cannot trigger paid calls.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Use POST.' })
  }

  const claude = getClaude()
  if (!claude) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set on the server.' })
  }

  try {
    const message = await claude.messages.create({
      model: FAST_MODEL,
      max_tokens: 100,
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: 'Reply with one short, friendly sentence saying you are ready to help someone study.' }],
    })
    const reply = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
    if (!reply) return res.status(502).json({ error: 'The AI sent an empty reply. Please try again.' })
    return res.status(200).json({ reply })
  } catch (err) {
    // Details go to the server log only.
    console.error('ping failed:', err?.status, err?.message)
    if (err instanceof Anthropic.AuthenticationError) {
      return res.status(502).json({ error: 'The API key was rejected. Check ANTHROPIC_API_KEY.' })
    }
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(503).json({ error: 'The AI is busy. Please try again in a minute.' })
    }
    return res.status(502).json({ error: 'The AI call failed. The server log has the details.' })
  }
}
