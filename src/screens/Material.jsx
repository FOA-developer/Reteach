import { useState } from 'react'
import { callApi } from '../lib/api.js'
import { MATERIAL_LIMIT } from '../lib/files.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import TextSource from '../ui/TextSource.jsx'
import { Button, ErrorNote, Field, inputClass, LinkButton, StepHeading } from '../ui/ui.jsx'

export default function Material({ course }) {
  const { change } = useStore()
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    setBusy(true)
    setError('')
    try {
      const { topics } = await callApi('outline', { text })
      change('addMaterial', {
        courseId: course.id,
        material: { id: crypto.randomUUID(), title: title.trim() || `Notes ${course.materials.length + 1}`, text },
        topics: topics.map((t) => ({ id: crypto.randomUUID(), title: t.title, sourceHeading: t.sourceHeading, sourceText: t.sourceText, status: 'not_started' })),
        offset: course.topics.length,
      })
      go(`course/${course.id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <div className="space-y-6 pt-4">
      <StepHeading>Add notes for {course.name}</StepHeading>
      <p>Start with one lecture. You can add more later.</p>
      <TextSource label="Your notes" hint="Paste them here, or fill this box from a file" value={text} onChange={setText} limit={MATERIAL_LIMIT} onName={(n) => setTitle((t) => t || n)} />
      <Field label="Name for these notes" hint="Optional"><input className={inputClass} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      {error && <ErrorNote onRetry={save}>{error}</ErrorNote>}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={busy || text.trim().length < 80} onClick={save}>{busy ? 'Finding the topics…' : 'Find the topics'}</Button>
        <LinkButton kind="quiet" to={`course/${course.id}`}>Not now</LinkButton>
      </div>
      {text.trim().length > 0 && text.trim().length < 80 && <p className="text-soft">Add a little more text, at least a few sentences.</p>}
      <p className="text-soft">Your text is sent to our AI provider to make the lessons. Leave out anything private.</p>
    </div>
  )
}
