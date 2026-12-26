import { toBlocks, toSections } from '../../shared/source.js'
import { callApi } from './api.js'
import { eachLimit } from './pdf.js'

export const TEXT_LIMIT = 390_000

// Turns the full text of one lecture into topics, each with its cards and sources.
// A part of a long PDF can have none, so callers decide what an empty list means.
export async function findTopics(text, materialId, onProgress = () => {}, patiently = (work) => work()) {
  if (text.length > TEXT_LIMIT) throw new Error('There is too much text here to use at once. Please split it into smaller files.')
  const sections = toSections(toBlocks(text))
  const results = []
  let done = 0
  onProgress('Finding the topics…')
  await eachLimit(sections, 3, async (blocks, i) => {
    results[i] = await patiently(() => callApi('outline', { blocks }))
    onProgress(`Finding the topics: ${++done} of ${sections.length} parts`)
  })
  const topics = results.flatMap((r) => r.topics).map((t) => ({ ...t, id: crypto.randomUUID(), materialId, status: 'not_started', progress: { done: [], missed: [] } }))
  const used = new Set(topics.flatMap((t) => t.segments.map((s) => s.page)))
  return { topics, unusedPages: [...new Set(results.flatMap((r) => r.unusedPages))].filter((p) => !used.has(p)) }
}
