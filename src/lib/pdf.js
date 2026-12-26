import { figureText, pageMark, pictureMark, teachesNothing } from '../../shared/source.js'
import { callApi } from './api.js'
import { shrinkPhoto } from './photos.js'

export const MAX_PAGES = 600
export const MAX_PDF_MB = 100
const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`

export async function openPdf(data) {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  try {
    // The extra files let pages with unusual fonts or scanned images draw properly.
    return await pdfjs.getDocument({
      data, cMapUrl: `${ASSETS}cmaps/`, cMapPacked: true, standardFontDataUrl: `${ASSETS}standard_fonts/`, wasmUrl: `${ASSETS}wasm/`, iccUrl: `${ASSETS}iccs/`,
    }).promise
  } catch (err) {
    throw new Error(err?.name === 'PasswordException'
      ? 'This PDF is locked with a password. Save an unlocked copy and try again.'
      : 'We couldn’t open this PDF. Try another copy.')
  }
}

// Rebuilds the lines of a page from where the text sits, keeping the indentation
// that code needs. The same lines are used later to highlight a passage.
export async function pageLines(page) {
  const { items, styles } = await page.getTextContent()
  const lines = []
  for (const item of items) {
    if (!item.str) continue
    const [, , c, d, x, y] = item.transform
    const height = Math.hypot(c, d) || item.height || 10
    const mono = /mono/i.test(styles[item.fontName]?.fontFamily ?? '')
    const last = lines.at(-1)
    const sameLine = last && Math.abs(last.y - y) < Math.max(last.height, height) * 0.5 && x >= last.right - height
    if (sameLine) {
      const gap = x - last.right
      if (gap > height * 0.2 && !last.text.endsWith(' ') && !item.str.startsWith(' ')) last.text += mono ? ' '.repeat(Math.max(1, Math.round(gap / (item.width / item.str.length || height * 0.55)))) : ' '
      last.text += item.str
      last.right = Math.max(last.right, x + item.width)
      last.height = Math.max(last.height, height)
      last.mono &&= mono || !item.str.trim()
    } else if (item.str.trim()) {
      lines.push({ text: item.str, x, y, right: x + item.width, height, mono, charWidth: item.width / item.str.length })
    }
  }
  return lines
}

function linesToText(lines) {
  if (!lines.length) return ''
  const left = Math.min(...lines.map((l) => l.x))
  const out = []
  let inCode = false
  lines.forEach((l, i) => {
    const code = l.mono && (lines[i - 1]?.mono || lines[i + 1]?.mono)
    const gap = i ? lines[i - 1].y - l.y : 0
    if (code !== inCode) { out.push('```'); inCode = code }
    else if (!code && i && (gap > l.height * 1.9 || gap < 0)) out.push('')
    const codeLeft = code ? Math.min(...lines.filter((x) => x.mono).map((x) => x.x)) : left
    const indent = Math.min(24, Math.max(0, Math.round((l.x - codeLeft) / (code ? l.charWidth : l.height))))
    out.push(' '.repeat(indent) + l.text.trimEnd())
  })
  if (inCode) out.push('```')
  return out.join('\n')
}

// Draws a page onto a canvas at the given width in pixels.
export async function drawPage(page, canvas, width, hidden = false) {
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  // Drawing for the screen pauses while the tab is hidden, so background reading draws as if for print.
  await page.render({ canvas, viewport, background: '#fff', intent: hidden ? 'print' : 'display' }).promise
  return viewport
}

async function pagePicture(page) {
  const canvas = document.createElement('canvas')
  const base = page.getViewport({ scale: 1 })
  // Long pages are limited by height, so small text stays readable without huge files.
  await drawPage(page, canvas, Math.min(1200, (1500 * base.width) / base.height), true)
  let data = ''
  for (const quality of [0.75, 0.55, 0.35]) {
    data = canvas.toDataURL('image/jpeg', quality).split(',')[1]
    if (data.length < 900_000) break
  }
  canvas.width = canvas.height = 0
  return data
}

// Pages with pictures, drawings, code or little text are looked at by the AI.
// Plain text pages are not, which saves time and money.
async function needsLook(page, lines, text) {
  if (text.replace(/\s/g, '').length < 120 || lines.some((l) => l.mono)) return true
  if (/[{};]\s*$|^\s*(for|while|if|def|class|return|struct|int|void)\b.*[({:;]/m.test(text)) return true
  const { OPS } = await import('pdfjs-dist')
  const { fnArray } = await page.getOperatorList()
  const images = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageXObjectRepeat, OPS.paintImageMaskXObject, OPS.shadingFill])
  let drawings = 0
  for (const fn of fnArray) {
    if (images.has(fn)) return true
    if (fn === OPS.constructPath && ++drawings > 6) return true
  }
  return false
}

export async function eachLimit(list, limit, work) {
  const queue = [...list.entries()]
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      // After a failure the rest is not started, so nothing is paid for and thrown away.
      try { await work(next[1], next[0]) } catch (err) { queue.length = 0; throw err }
    }
  }))
}

export async function openFile(file) {
  if (file.size > MAX_PDF_MB * 1024 * 1024) throw new Error(`This PDF is over ${MAX_PDF_MB} MB. Try a compressed copy.`)
  const doc = await openPdf(new Uint8Array(await file.arrayBuffer()))
  if (doc.numPages <= MAX_PAGES) return doc
  const count = doc.numPages
  await doc.loadingTask.destroy()
  throw new Error(`This PDF has ${count} pages. The most we can read is ${MAX_PAGES}.`)
}

// Reads some pages: their text, then whatever only shows up when you look at them.
// "patiently" lets the caller wait and try again while the AI is busy.
export async function readPages(doc, first, last, say = () => {}, patiently = (work) => work()) {
  const pages = []
  const look = []
  for (let n = first; n <= last; n++) {
    say(`Reading page ${n} of ${doc.numPages}`)
    const page = await doc.getPage(n)
    const lines = await pageLines(page)
    const entry = { page: n, text: linesToText(lines), figures: [] }
    pages.push(entry)
    if (!teachesNothing(entry.text) && await needsLook(page, lines, entry.text)) look.push(entry)
    page.cleanup()
  }
  const batches = []
  for (let i = 0; i < look.length; i += 3) batches.push(look.slice(i, i + 3))
  const unread = []
  const where = `on pages ${first} to ${last} of ${doc.numPages}`
  if (look.length) say(`Looking at diagrams and code ${where}`)
  await eachLimit(batches, 3, async (batch) => {
    const send = []
    for (const p of batch) {
      const page = await doc.getPage(p.page)
      send.push({ page: p.page, text: p.text.slice(0, 8000), image: await pagePicture(page) })
      page.cleanup()
    }
    const ask = () => patiently(() => callApi('pages', { pages: send }))
    try {
      const { pages: seen } = await ask().catch((err) => { if (!err.unusable) throw err; return ask() })
      for (const s of seen) {
        const p = pages[s.page - first]
        if (!p.text.trim()) p.text = s.text
        p.figures = s.figures
      }
    } catch (err) {
      // Carrying on without the AI would quietly lose every diagram, so only skip a page it can't use.
      if (!err.unusable) throw err
      unread.push(...batch.map((p) => p.page))
    }
  })
  // Checked after looking too, because a scanned page has no text until then.
  const skipped = pages.filter((p) => teachesNothing(p.text)).map((p) => p.page)
  const text = pages.filter((p) => !skipped.includes(p.page)).map((p) => [pageMark(p.page), p.text, ...p.figures.map((f) => `\n[${f.kind}: ${f.title}]\n${f.content.replace(/\n\s*\n/g, '\n')}\n`)].join('\n')).join('\n')
  return { text, skipped, unread: unread.sort((a, b) => a - b) }
}

const toBlob = (base64) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })

// Past questions: every page is looked at and its picture kept, because a question
// often can't be answered without its drawing.
async function lookAt(items, say) {
  const batches = []
  for (let i = 0; i < items.length; i += 3) batches.push(items.slice(i, i + 3))
  let done = 0
  let unread = 0
  await eachLimit(batches, 3, async (batch) => {
    const ask = () => callApi('pages', { pages: batch.map((p) => ({ page: p.page, text: p.text.slice(0, 8000), image: p.image })) })
    try {
      const { pages } = await ask().catch(ask)
      for (const seen of pages) {
        const p = items[seen.page - 1]
        if (!p.text.trim()) p.text = seen.text
        p.figures = seen.figures
      }
    } catch (err) {
      // The words and the picture are still kept if a typed page can't be looked at.
      if (!err.unusable || batch.some((p) => !p.text.trim())) throw err
      unread += batch.length
    }
    done += batch.length
    say(`Looking for drawings: ${done} of ${items.length} pages`)
  })
  const pictures = new Map()
  const text = items.filter((p) => p.text.trim() || p.figures.length).map((p) => {
    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
    pictures.set(id, toBlob(p.image))
    return [pictureMark(id), p.text.trim(), ...p.figures.map((f) => `\n${figureText(f)}`)].join('\n')
  }).join('\n\n')
  if (!text) throw new Error('We couldn’t find anything to read. Try a brighter, straighter photo or another copy.')
  return { text, pictures, unread, figures: items.reduce((n, p) => n + p.figures.length, 0) }
}

export async function readPastPdf(file, say, maxPages = 60) {
  const doc = await openFile(file)
  try {
    if (doc.numPages > maxPages) throw new Error(`This PDF has ${doc.numPages} pages. For past questions, please use one with up to ${maxPages}.`)
    const items = []
    for (let n = 1; n <= doc.numPages; n++) {
      say(`Reading page ${n} of ${doc.numPages}`)
      const page = await doc.getPage(n)
      items.push({ page: n, text: linesToText(await pageLines(page)), image: await pagePicture(page), figures: [] })
      page.cleanup()
    }
    return await lookAt(items, say)
  } finally {
    await doc.loadingTask.destroy()
  }
}

export async function readPastPhotos(files, say) {
  say('Reading your photos…')
  const items = []
  for (const file of files) items.push({ page: items.length + 1, text: '', image: (await shrinkPhoto(file, 1500, 1_150_000)).data, figures: [] })
  return lookAt(items, say)
}
