import { useId, useState } from 'react'
import { withoutPageMarks } from '../../shared/source.js'
import { callApi } from '../lib/api.js'
import { readShortPdf } from '../lib/pdf.js'
import { shrinkPhoto } from '../lib/photos.js'
import { ErrorNote, Field, inputClass } from './ui.jsx'

export function FilePicker({ label, accept, multiple = false, disabled, onFiles, primary = false }) {
  const id = useId()
  return (
    <span className="relative inline-flex">
      <input id={id} type="file" accept={accept} multiple={multiple} disabled={disabled} className="peer sr-only" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFiles(files) }} />
      <label htmlFor={id} className={`inline-flex min-h-12 items-center rounded-md border-2 border-pen px-5 font-bold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-pen peer-disabled:opacity-55 ${primary ? 'bg-pen text-white hover:bg-pen-dark' : 'bg-sheet text-pen hover:bg-wash'}`}>{label}</label>
    </span>
  )
}

// Paste text, or fill the box from photos or a PDF. The student always sees the
// text and can correct it before anything is done with it.
export default function TextSource({ label, hint, value, onChange, limit, pdf = false }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  async function run(work) {
    setError('')
    setNote('')
    try { await work() } catch (err) { setError(err.message) } finally { setBusy('') }
  }
  function add(text, message) {
    const all = [value.trim(), text].filter(Boolean).join('\n\n')
    onChange(all.slice(0, limit))
    setNote(all.length > limit ? 'Only part of it fits, so the end was left out. Check the text below.' : message)
  }
  const usePdf = ([file]) => run(async () => add(withoutPageMarks(await readShortPdf(file, setBusy)), 'Check the text below.'))
  const usePhotos = (files) => run(async () => {
    if (files.length > 3) throw new Error('Please add up to 3 photos at a time.')
    setBusy('Reading your photos…')
    const images = await Promise.all(files.map((f) => shrinkPhoto(f)))
    add((await callApi('transcribe', { images })).text, 'Check the text below. Photos can be misread.')
  })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {pdf && <FilePicker label="Choose a PDF" accept="application/pdf,.pdf" disabled={Boolean(busy)} onFiles={usePdf} />}
        <FilePicker label="Add photos" accept="image/*" multiple disabled={Boolean(busy)} onFiles={usePhotos} />
      </div>
      <div role="status">{busy && <p className="font-bold">{busy}</p>}{note && <p>{note}</p>}</div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label={label} hint={hint}>
        <textarea className={`${inputClass} min-h-56`} maxLength={limit} value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      {value.length > limit * 0.9 && <p className="text-soft">{value.length.toLocaleString()} of {limit.toLocaleString()} characters used.</p>}
    </div>
  )
}
