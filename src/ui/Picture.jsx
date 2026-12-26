import { useEffect, useRef, useState } from 'react'
import { getPicture } from '../lib/fileStore.js'
import { Button, RichText } from './ui.jsx'

function Picture({ id, blob, alt, small, onFail }) {
  const dialog = useRef(null)
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  const fail = useRef(onFail)
  fail.current = onFail
  useEffect(() => {
    let live = true
    let made
    Promise.resolve(blob ?? getPicture(id)).then((file) => {
      if (!live) return
      made = URL.createObjectURL(file)
      setUrl(made)
    }).catch((err) => { console.error(err); if (live) { setFailed(true); fail.current?.() } })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [id, blob])
  if (failed) return small ? <span className="grid h-32 w-24 place-items-center border border-rule p-2 text-center text-base">Picture missing</span> : null
  if (!url) return <p className="font-bold">Opening the page…</p>
  return (
    <>
      <button type="button" aria-label={`Open larger: ${alt}`} onClick={() => dialog.current.showModal()} className="block">
        <img src={url} alt={alt} className={small ? 'h-32 w-auto border border-rule bg-white' : 'max-h-[70vh] w-auto max-w-full border border-rule bg-white'} />
      </button>
      <dialog ref={dialog} aria-label={alt} className="m-auto h-[94dvh] max-h-none w-[min(96vw,60rem)] max-w-none rounded-lg bg-sheet p-0 text-ink backdrop:bg-ink/60">
        <div className="flex h-full flex-col">
          <div className="flex justify-end border-b border-rule px-4 py-2"><Button kind="secondary" onClick={() => dialog.current.close()}>Close</Button></div>
          <div className="min-h-0 flex-1 overflow-auto p-4" tabIndex={0} aria-label="Page picture"><img src={url} alt="" className="w-full min-w-[44rem] bg-white" /></div>
        </div>
      </dialog>
    </>
  )
}

export const PagePictures = ({ ids, pending, small }) => <div className="flex flex-wrap gap-3">{ids.map((id, i) => <Picture key={id} id={id} blob={pending?.get(id)} small={small} alt={`Past question page ${i + 1}`} />)}</div>

// The page a past question came from. It is open when the question has a drawing.
// If the picture is missing, the drawing is given in words instead.
export function QuestionPictures({ question }) {
  const { figures = [], pictures = [] } = question
  const [missing, setMissing] = useState(false)
  const [open, setOpen] = useState(figures.length > 0)
  const words = figures.map((f) => <div key={f.title + f.content}><p className="font-bold">{f.kind}: {f.title}</p><RichText text={f.kind === 'Code' && !f.content.includes('```') ? `\`\`\`\n${f.content}\n\`\`\`` : f.content} className="whitespace-pre-line" /></div>)
  if (!pictures.length || missing) return words.length ? <div className="space-y-3 border-t border-rule pt-3">{words}</div> : null
  const alt = figures.length ? `Your past question page, with ${figures.map((f) => f.title).join(', ')}` : 'Your past question page'
  return (
    <div className="space-y-3">
      {open ? pictures.map((id) => <Picture key={id} id={id} alt={alt} onFail={() => setMissing(true)} />) : <Button kind="quiet" className="!px-0" onClick={() => setOpen(true)}>See the original page</Button>}
      {words.length > 0 && <details><summary className="min-h-11 py-2 font-bold text-pen">The drawing in words</summary><div className="space-y-3">{words}</div></details>}
    </div>
  )
}
