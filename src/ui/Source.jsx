import { useEffect, useRef, useState } from 'react'
import { PAGE_MARK, pageMark, pagesOf } from '../../shared/source.js'
import { getPdf } from '../lib/fileStore.js'
import { drawPage, pageLines } from '../lib/pdf.js'
import { useStore } from '../lib/store.jsx'
import { Button } from './ui.jsx'

const squash = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// One page of the original PDF, with the passage a card came from highlighted.
export function PageImage({ materialId, page, segments = [], onFail, onFound }) {
  const holder = useRef(null)
  const [marks, setMarks] = useState([])
  const [ready, setReady] = useState(false)
  const callbacks = useRef({})
  callbacks.current = { onFail, onFound }
  const passage = segments.filter((s) => s.page === page).map((s) => s.text).join('\n')

  useEffect(() => {
    let live = true
    setReady(false)
    setMarks([])
    async function show() {
      const doc = await getPdf(materialId)
      if (!live) return
      const source = await doc.getPage(page)
      const canvas = document.createElement('canvas')
      const viewport = await drawPage(source, canvas, 1500)
      if (!live) return
      canvas.style.cssText = 'display:block;width:100%;height:auto'
      holder.current.replaceChildren(canvas)
      setReady(true)
      const wanted = squash(passage)
      const found = (await pageLines(source)).filter((l) => { const t = squash(l.text); return t.length > 3 && wanted.includes(t) })
      if (!live) return
      setMarks(found.map((l) => {
        const [x1, y1] = viewport.convertToViewportPoint(l.x, l.y + l.height)
        const [x2, y2] = viewport.convertToViewportPoint(l.right, l.y - l.height * 0.25)
        const pct = (n, of) => `${(100 * n) / of}%`
        return { left: pct(Math.min(x1, x2), viewport.width), top: pct(Math.min(y1, y2), viewport.height), width: pct(Math.abs(x2 - x1), viewport.width), height: pct(Math.abs(y2 - y1), viewport.height) }
      }))
      callbacks.current.onFound?.(found.length)
    }
    show().catch((err) => { console.error(err); if (live) callbacks.current.onFail?.() })
    return () => { live = false }
  }, [materialId, page, passage])

  return (
    <div className="relative overflow-hidden border border-rule bg-white">
      <div ref={holder} role="img" aria-label={`Page ${page} of your material`} />
      {!ready && <p className="p-6 font-bold">Opening page {page}…</p>}
      {marks.map((m, i) => <span key={i} data-mark aria-hidden="true" className="absolute bg-marker mix-blend-multiply" style={m} />)}
    </div>
  )
}

// The same thing for pasted text, photos and the sample: the notes with the passage marked.
function TextView({ text, segments }) {
  const mark = useRef(null)
  useEffect(() => { mark.current?.scrollIntoView({ block: 'center' }) }, [])
  // Works line by line, because spacing can differ between the notes and the card's source.
  const wanted = segments.map((s) => squash(s.text)).filter(Boolean)
  let first = true
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        const page = PAGE_MARK.exec(line)
        if (page) return <h3 key={i} className="pt-4 text-lg">Page {page[1]}</h3>
        const plain = squash(line)
        const hit = plain.length > 3 && wanted.some((w) => w.includes(plain) || plain.includes(w))
        const ref = hit && first ? mark : undefined
        if (hit) first = false
        return <p key={i} ref={ref} className="min-h-4 whitespace-pre-wrap">{hit ? <mark data-mark className="bg-marker text-ink">{line}</mark> : line}</p>
      })}
    </div>
  )
}

// PDFs keep their text only in their topics. This puts it back in page order.
function textFromTopics(courses, materialId) {
  const pages = new Map()
  for (const t of courses.flatMap((c) => c.topics)) {
    if (t.materialId !== materialId) continue
    for (const s of t.segments) pages.set(s.page, (pages.get(s.page) ?? new Set()).add(s.text))
  }
  return [...pages].sort((a, b) => a[0] - b[0]).map(([page, texts]) => [pageMark(page), ...texts].join('\n\n')).join('\n')
}

export function SourceViewer({ material, segments = [], startPage, onClose }) {
  const dialog = useRef(null)
  const { courses } = useStore()
  const pages = pagesOf(segments)
  const [page, setPage] = useState(startPage ?? pages[0] ?? 1)
  const [asText, setAsText] = useState(material.kind !== 'pdf')
  const [missing, setMissing] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [found, setFound] = useState(null)
  useEffect(() => { dialog.current.showModal() }, [])
  const total = material.pageCount ?? 1
  const move = (n) => { setFound(null); setPage(n) }

  return (
    <dialog ref={dialog} aria-labelledby="source-title" onCancel={(e) => { e.preventDefault(); onClose() }} className="m-auto h-[94dvh] max-h-none w-[min(96vw,60rem)] max-w-none rounded-lg bg-sheet p-0 text-ink backdrop:bg-ink/60">
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-rule px-4 py-2">
          <h2 id="source-title" className="min-w-0 flex-1 truncate text-lg">{material.title}</h2>
          <Button kind="secondary" onClick={onClose}>Close</Button>
        </div>
        {!asText && (
          <div className="flex flex-wrap items-center gap-x-3 border-b border-rule px-4 py-2">
            <Button kind="quiet" className="!px-1" disabled={page <= 1} onClick={() => move(page - 1)}>Previous</Button>
            <span aria-live="polite" className="font-bold">Page {page} of {total}</span>
            <Button kind="quiet" className="!px-1" disabled={page >= total} onClick={() => move(page + 1)}>Next</Button>
            <Button kind="quiet" className="!px-1" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? 'Fit to screen' : 'Zoom in'}</Button>
            {pages.length > 0 && !pages.includes(page) && <Button kind="quiet" className="!px-1" onClick={() => move(pages[0])}>Back to the source</Button>}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-auto p-4" tabIndex={0} aria-label="Your material">
          {missing && <p className="mb-3 font-bold">The original file isn’t available, so here is the text we read from it.</p>}
          {asText ? <TextView text={material.text || textFromTopics(courses, material.id)} segments={segments} /> : (
            <>
              {pages.includes(page) && found === 0 && <p className="mb-3">Look at the picture or diagram on this page.</p>}
              <div className={zoom ? 'w-[200%]' : ''}><PageImage materialId={material.id} page={page} segments={segments} onFound={setFound} onFail={() => { setMissing(true); setAsText(true) }} /></div>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}

// "From Week 3, page 14". Opens the material at that exact place.
export function SourceLink({ material, segments, heading }) {
  const [open, setOpen] = useState(false)
  const pages = pagesOf(segments)
  if (!material) return <p className="text-base text-soft">From your notes: “{heading}”</p>
  const where = pages.length ? `${material.title}, page${pages.length > 1 ? 's' : ''} ${pages.join(', ')}` : `${material.title}${heading ? `, “${heading}”` : ''}`
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-left text-base text-pen underline decoration-2 underline-offset-4 hover:text-pen-dark">From {where}</button>
      {open && <SourceViewer material={material} segments={segments} onClose={() => setOpen(false)} />}
    </>
  )
}

// The page itself beside a card that relies on a diagram. Click to open it large.
export function SourcePage({ material, page, segments }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <>
      <button type="button" aria-label={`Open page ${page} larger`} onClick={() => setOpen(true)} className="block w-full"><PageImage materialId={material.id} page={page} segments={segments} onFail={() => setFailed(true)} /></button>
      {open && <SourceViewer material={material} segments={segments} startPage={page} onClose={() => setOpen(false)} />}
    </>
  )
}
