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

// Past questions. Each page starts with a line naming its saved picture, and each
// drawing is a "[Diagram: title]" line with its description below, up to a blank line.
const PICTURE_MARK = /^\[\[Page picture ([a-f0-9]{12})\]\]$/
export const pictureMark = (id) => `[[Page picture ${id}]]`
export const picturesIn = (text) => [...new Set([...String(text).matchAll(/^\[\[Page picture ([a-f0-9]{12})\]\]$/gm)].map((m) => m[1]))]
export const figureText = (f) => `[${f.kind}: ${f.title}]\n${f.content.replace(/\n\s*\n/g, '\n').trim()}`

// Splits the text into pages, with drawings kept apart from the words around them.
// "body" holds the words, with [Figure n] where each drawing sits.
export function parsePast(text) {
  const pages = [{ picture: null, lines: [] }]
  const figures = []
  let figure = null
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    const mark = PICTURE_MARK.exec(line)
    if (mark) { figure = null; pages.push({ picture: mark[1], lines: [] }); continue }
    const tag = /^\[(Diagram|Chart|Table|Code|Formula|Picture): (.*?)\]?$/.exec(line)
    if (tag) {
      figure = { kind: tag[1], title: tag[2], content: '', page: pages.length - 1 }
      pages.at(-1).lines.push(`[Figure ${figures.length}]`)
      figures.push(figure)
    } else if (figure && line.trim()) figure.content += `${figure.content ? '\n' : ''}${line}`
    else { figure = null; pages.at(-1).lines.push(line) }
  }
  return { pages: pages.map((p) => ({ picture: p.picture, body: p.lines.join('\n').trim() })), figures }
}

// Finds a copied question in the source words. Labels from a drawing can sit in the
// middle of a PDF's text, so a longer question may have a few extra words between its own.
export function locate(question, source) {
  const n = question.length
  if (!n) return null
  let best = null
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== question[0]) continue
    let at = i
    let hits = 1
    for (let k = 1; k < n; k++) {
      const next = source.indexOf(question[k], at + 1)
      if (next > 0 && next - at <= 40) { at = next; hits++ }
    }
    if (hits === n && at - i === n - 1) return { start: i, end: at }
    if (n >= 8 && hits / n >= 0.9 && at - i <= n * 1.5 + 60 && (!best || hits > best.hits || (hits === best.hits && at - i < best.end - best.start))) best = { start: i, end: at, hits }
  }
  return best
}

// Contents pages and the index name every topic but teach none of them. A preface or
// a list of references is no better. They are found by their shape, so they never become cards.
const LEADER = /(?:[.·…]\s*){4,}\s*(?:\d+|[ivxlc]+)\s*$/i // "Quadratic Equations . . . . . 310"
const NUMBERED = /^\s*(?:chapter\s+|part\s+|appendix\s+)?(?:\d+|[A-Z])(?:\.\d+)*\.?\s+\S.*\s\d{1,4}\s*$/i // "9.8 Quadratic Equations 310"
const INDEXED = /^\s*[^\d\s].*?,\s*\d{1,4}(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d{1,4}(?:\s*[-–]\s*\d+)?)*\s*,?\s*$/ // "crossover, 50, 109"
const FRONT = /^(?:\S{1,6}\s+)?(?:preface|foreword|dedication|acknowledge?ments?|about the (?:book|authors?))(?:\s+\S{1,6})?$/i
const REFERENCES = /^(?:\S{1,6}\s+)?(?:references|bibliography)(?:\s+\S{1,6})?$/i
export function teachesNothing(text) {
  const all = text.split('\n').map((l) => l.trim()).filter(Boolean)
  // Descriptions of figures don't count, only the page's own words.
  const figure = all.findIndex(isFigure)
  const lines = figure > 0 ? all.slice(0, figure) : all
  if (!lines.length) return false
  const share = (re) => lines.filter((l) => re.test(l)).length / lines.length
  if (share(LEADER) >= 0.4 || FRONT.test(lines[0])) return true
  // "References" can also be a lesson, in C++ for example, so the entries must look like references.
  if (REFERENCES.test(lines[0]) && lines.filter((l) => /^\[?\d+[\].]\s|\b(?:19|20)\d\d\b/.test(l)).length >= 3) return true
  if (lines.length < 6) return false
  const heading = lines.slice(0, 4).join('\n')
  // Without the dots, page numbers that only ever go up tell a contents list from a table.
  const numbers = lines.filter((l) => NUMBERED.test(l)).map((l) => Number(/(\d+)$/.exec(l)[1]))
  const rising = numbers.every((n, i) => !i || n >= numbers[i - 1]) && numbers.at(-1) > numbers[0]
  if (rising && share(NUMBERED) >= (/^(table of )?contents$/im.test(heading) ? 0.4 : 0.6)) return true
  return lines.length >= 15 && share(INDEXED) >= (/^index$/im.test(heading) ? 0.4 : 0.6)
}

// Removes topics made only from such pages, for material read before the app knew to skip them.
export function withoutListTopics(topics) {
  const pages = new Map()
  const key = (t, page) => `${t.materialId}:${page}`
  for (const t of topics) for (const s of t.segments ?? []) if (s.page && !isFigure(s.text)) pages.set(key(t, s.page), (pages.get(key(t, s.page)) ?? new Set()).add(s.text))
  const empty = new Set([...pages].filter(([, texts]) => teachesNothing([...texts].join('\n'))).map(([k]) => k))
  return topics.filter((t) => !t.segments?.length || !t.segments.every((s) => s.page && empty.has(key(t, s.page))))
}
