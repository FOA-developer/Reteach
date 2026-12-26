import Anthropic from '@anthropic-ai/sdk'

export const MAIN_MODEL = 'claude-sonnet-5-6'
export const FAST_MODEL = 'claude-haiku-5-5'

// Created per call so a missing key gives a clear error instead of a crash on load.
// Retries and timeout are kept low so we answer before the serverless limit.
export function getClaude() {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return null
  return new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 })
}
