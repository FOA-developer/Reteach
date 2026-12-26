import { useState } from 'react'
import { findTopics } from '../lib/material.js'
import { MAX_PAGES } from '../lib/pdf.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { isActive, useUploads } from '../lib/uploads.jsx'
import TextSource, { FilePicker } from '../ui/TextSource.jsx'
import { Button, ErrorNote, Field, inputClass, LinkButton, StepHeading } from '../ui/ui.jsx'

const MAX_FILES = 5
const PASTE_LIMIT = 100_000

export default function Material({ course }) {
  const { change } = useStore()
  const uploads = useUploads()
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [pasting, setPasting] = useState('')
  const [pasteError, setPasteError] = useState('')
  const jobs = uploads.jobs.filter((j) => j.courseId === course.id)
  const reading = jobs.some(isActive)

  function addFiles(files) {
    setError('')
    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (pdfs.length < files.length) setError('Only PDFs can be added here. Save slides as a PDF first, or use photos or text below.')
    if (pdfs.length > MAX_FILES) setError(`You can add ${MAX_FILES} at a time. We took the first ${MAX_FILES}, so add the rest after.`)
    uploads.addFiles(course.id, pdfs.slice(0, MAX_FILES))
  }
  async function savePasted() {
    setPasteError('')
    try {
      const id = crypto.randomUUID()
      const { topics } = await findTopics(text, id, setPasting)
      if (!topics.length) throw new Error('We couldn’t find anything to teach in this text.')
      change('addMaterial', { courseId: course.id, material: { id, title: title.trim() || `Notes ${course.materials.length + 1}`, text, kind: 'text', pageCount: null }, topics })
      go(`course/${course.id}`)
    } catch (err) {
      setPasteError(err.message)
      setPasting('')
    }
  }

  return (
    <div className="space-y-6 pt-4">
      <StepHeading>Add material for {course.name}</StepHeading>
      <p>Choose up to {MAX_FILES} PDFs at once, each up to {MAX_PAGES} pages. We read the text, code and diagrams, and keep each file’s topics together.</p>
      <FilePicker primary={!course.topics.length} label={jobs.length ? 'Add more PDFs' : 'Choose PDFs'} accept="application/pdf,.pdf" multiple onFiles={addFiles} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {reading && <p><span className="font-bold">You don’t have to wait here.</span> Study or look around while we read. Just keep this browser tab open. If it closes, you can carry on from the course page.</p>}
      {jobs.length > 0 && (
        <ul className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
          {jobs.map((j) => (
            <li key={j.id} className="space-y-1 px-5 py-4">
              <p className="font-bold break-words"><span aria-hidden="true">{{ done: '✓ ', failed: '! ' }[j.state] ?? ''}</span>{j.name}</p>
              <p className="tabular-nums">{j.note}</p>
              {isActive(j) && j.pagesRead > 0 && <p>Topics up to page {j.pagesRead} are ready to study.</p>}
              {j.warnings.map((w) => <p key={w} className="text-soft">{w}</p>)}
              {j.state === 'failed' && <div className="flex flex-wrap gap-3"><Button kind="secondary" onClick={() => uploads.retry(j)}>Try again</Button><Button kind="quiet" onClick={() => uploads.dismiss([j.id])}>Clear</Button></div>}
              {isActive(j) && <Button kind="quiet" className="!px-0" aria-label={`Stop reading ${j.name}`} onClick={() => uploads.stop(j)}>Stop</Button>}
            </li>
          ))}
        </ul>
      )}
      {course.topics.length > 0 && jobs.length > 0 && <LinkButton to={`course/${course.id}`}>See the topics</LinkButton>}

      <details className="rounded-lg border border-rule bg-sheet px-5 py-3">
        <summary className="min-h-11 py-2 font-bold">Use photos or pasted text instead</summary>
        <div className="space-y-5 py-4">
          <TextSource label="Your notes" hint="Paste them here, or fill this box from photos" value={text} onChange={setText} limit={PASTE_LIMIT} />
          <Field label="Name for these notes" hint="Optional"><input className={inputClass} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          {pasteError && <ErrorNote onRetry={savePasted}>{pasteError}</ErrorNote>}
          <Button disabled={Boolean(pasting) || text.trim().length < 80} onClick={savePasted}>{pasting || 'Find the topics'}</Button>
        </div>
      </details>
      <p className="text-soft">Your material is sent to our AI provider to make the lessons. Leave out anything private.</p>
      <LinkButton kind="quiet" className="!px-0" to={`course/${course.id}`}>Back to the course</LinkButton>
    </div>
  )
}
