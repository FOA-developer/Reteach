import { useId, useState } from 'react'
import { callApi } from '../lib/api.js'
import { readPdf, shrinkPhoto } from '../lib/files.js'
import { Button, ErrorNote, Field, inputClass } from './ui.jsx'

// Paste text, or fill the box from a PDF or photos. The student always sees the
// text and can correct it before anything is done with it.
export default function TextSource({ label, hint, value, onChange, limit, onName }) {
  const id = useId()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [pdf, setPdf] = useState(null)

  async function run(work) {
    setError('')
    setNote('')
    try { await work() } catch (err) { setError(err.message) } finally { setBusy('') }
  }
  const usePdf = (file, fromPage = 1) => run(async () => {
    setPdf(null)
    setBusy('Opening the PDF…')
    const out = await readPdf(file, { fromPage, limit, onProgress: (n, total) => setBusy(`Reading page ${n} of ${total}…`) })
    if (out.looksScanned) throw new Error('This PDF looks like a scan, so there is almost no text in it. Paste the text instead, or add photos of the pages.')
    onChange(out.text)
    onName?.(file.name.replace(/\.pdf$/i, ''))
    const more = out.lastPage < out.total
    setNote(more ? `Pages ${out.fromPage} to ${out.lastPage} of ${out.total} fit. Use these first, then come back for the rest.` : `Read ${out.lastPage - out.fromPage + 1} pages. Check the text below.`)
    if (more) setPdf({ file, next: out.lastPage + 1 })
  })
  const usePhotos = (files) => run(async () => {
    if (files.length > 3) throw new Error('Please add up to 3 photos at a time.')
    setPdf(null)
    setBusy('Reading your photos…')
    const images = await Promise.all(files.map((f) => shrinkPhoto(f)))
    const { text } = await callApi('transcribe', { images })
    onChange([value.trim(), text].filter(Boolean).join('\n\n').slice(0, limit))
    setNote('Check the text below. Photos can be misread.')
  })
  const picker = (suffix, text, accept, multiple, onFiles) => (
    <span className="relative inline-flex">
      <input id={id + suffix} type="file" accept={accept} multiple={multiple} disabled={Boolean(busy)} className="peer sr-only" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFiles(files) }} />
      <label htmlFor={id + suffix} className="inline-flex min-h-12 items-center rounded-md border-2 border-pen bg-sheet px-5 font-bold text-pen hover:bg-wash peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-pen peer-disabled:opacity-55">{text}</label>
    </span>
  )
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {picker('pdf', 'Choose a PDF', 'application/pdf,.pdf', false, ([f]) => usePdf(f))}
        {picker('photo', 'Add photos', 'image/*', true, usePhotos)}
      </div>
      <div role="status">{busy && <p className="font-bold">{busy}</p>}{note && <p>{note}</p>}</div>
      {pdf && <Button kind="quiet" className="!px-0" onClick={() => usePdf(pdf.file, pdf.next)}>Replace with pages from {pdf.next} on</Button>}
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label={label} hint={hint}>
        <textarea className={`${inputClass} min-h-56`} maxLength={limit} value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      {value.length > limit * 0.9 && <p className="text-soft">{value.length.toLocaleString()} of {limit.toLocaleString()} characters used.</p>}
    </div>
  )
}
