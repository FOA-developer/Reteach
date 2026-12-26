// How material text is stored: "[[Page 4]]" on its own line starts page 4, and
// anything the AI read from a picture starts with a tag such as "[Diagram: ...]".
export const PAGE_MARK = /^\[\[Page (\d+)\]\]$/
export const FIGURE_TAG = /^\[(Diagram|Chart|Table|Code|Formula|Picture): /
export const pageMark = (n) => `[[Page ${n}]]`
export const isFigure = (text) => FIGURE_TAG.test(text)
export const withoutPageMarks = (text) => text.replace(/^\[\[Page \d+\]\]\n?/gm, '').trim()

const MAX_BLOCK = 700

// Splits material into blocks that know their page. Indentation is kept, because
// code depends on it. Figures and fenced code stay in one piece where they fit.
export function toBlocks(text) {
  const blocks = []
  let page = null
  let lines = []
  let size = 0
  let fenced = false
  const push = () => {
    const body = lines.join('\n').replace(/^\s*\n|\s+$/g, '')
    if (body.trim()) blocks.push({ page, text: body })
    lines = []
    size = 0
  }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    const mark = PAGE_MARK.exec(line)
    if (mark) { push(); fenced = false; page = Number(mark[1]); continue }
    const inFigure = lines.length > 0 && isFigure(lines[0])
    if (FIGURE_TAG.test(line)) push()
    if (line.startsWith('```')) {
      if (!fenced && !inFigure) push()
      fenced = !fenced
      lines.push(line)
      if (!fenced && !inFigure) push()
      continue
    }
    if (!line.trim() && !fenced) { push(); continue }
    const limit = fenced || inFigure ? 3000 : MAX_BLOCK
    // A single very long line is cut at sentence ends.
    const pieces = line.length > limit ? line.match(new RegExp(`.{1,${limit - 100}}(?:[.!?]\\s|$)|.{1,${limit - 100}}`, 'g')) : [line]
    for (const piece of pieces) {
      if (size && size + piece.length > limit) push()
      lines.push(piece)
      size += piece.length + 1
    }
  }
  push()
  return blocks
}

// Cuts long material into sections for separate AI calls, only ever between blocks.
export function toSections(blocks, maxChars = 14_000) {
  const sections = [[]]
  let size = 0
  for (const block of blocks) {
    if (size && size + block.text.length > maxChars) { sections.push([]); size = 0 }
    sections.at(-1).push(block)
    size += block.text.length
  }
  return sections.filter((s) => s.length)
}

export const pagesOf = (segments) => [...new Set(segments.map((s) => s.page).filter(Boolean))].sort((a, b) => a - b)

export const squash = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// Picks the topics that share the most words with the question, to keep each call small.
export function closestTopics(question, topics, count = 6) {
  const words = new Set(squash(question).split(' ').filter((w) => w.length > 3))
  const score = (t) => {
    const text = new Set(squash(`${t.title} ${t.sourceText}`).split(' '))
    return [...words].filter((w) => text.has(w)).length
  }
  return topics.map((t, i) => ({ t, i, s: score(t) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, count).map((x) => x.t)
}
