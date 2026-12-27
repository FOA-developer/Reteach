import { useRef, useState } from 'react'
import { parsePast, picturesIn } from '../../shared/source.js'
import { callApi } from '../lib/api.js'
import { savePicture } from '../lib/fileStore.js'
import { styleSummary } from '../lib/engine.js'
import { useStore } from '../lib/store.jsx'
import { PagePictures } from '../ui/Picture.jsx'
import TextSource from '../ui/TextSource.jsx'
import { Button, ErrorNote, Field, inputClass, LinkButton, Loading, Origin, RichText, Sheet, StepHeading } from '../ui/ui.jsx'

function StyleCard({ style }) {
  const s = styleSummary(style)
  return (
    <Sheet className="space-y-4">
      <p className="font-display text-2xl font-bold sm:text-3xl">{s.headline}</p>
      <p className="text-lg">{s.parts} {s.marks}</p>
      {s.lowConfidence && <p className="font-bold">This is from only {s.total} {s.total === 1 ? 'question' : 'questions'}, so treat it as a rough guide. Five or more works better.</p>}
      <p>{style.structure} {style.difficulty}</p>
      {s.verbs.length > 0 && <p><span className="font-bold">Words they use most:</span> {s.verbs.map((v) => `${v.verb} (${v.count})`).join(', ')}</p>}
      <details><summary className="min-h-11 py-2 font-bold">See the {s.total} questions we counted</summary><ol className="list-decimal space-y-2 py-2 pl-6">{style.questions.map((q, i) => <li key={i} className="whitespace-pre-line">{q.text}{q.figures?.length > 0 && <span className="block font-bold">With its drawing</span>}</li>)}</ol></details>
      <Origin origin={style.origin} />
    </Sheet>
  )
}

function Compare({ course }) {
  const [topicId, setTopicId] = useState(course.topics[0].id)
  const [state, setState] = useState({})
  async function run() {
    const topic = course.topics.find((t) => t.id === topicId)
    const ask = (style) => callApi('questions', { topics: [{ id: topic.id, title: topic.title, sourceText: topic.sourceText }], style, count: 1 })
    setState({ busy: true })
    try {
      const [plain, styled] = await Promise.all([ask(null), ask(course.style)])
      setState({ plain: plain.questions[0], styled: styled.questions[0], origin: styled.origin })
    } catch (err) { setState({ error: err.message }) }
  }
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">Same topic, two ways of asking</h2>
      <Field label="Topic">
        <select className={inputClass} value={topicId} onChange={(e) => { setTopicId(e.target.value); setState({}) }}>{course.topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
      </Field>
      <Button disabled={state.busy} onClick={run}>{state.busy ? 'Writing both…' : 'Show the difference'}</Button>
      {state.error && <ErrorNote onRetry={run}>{state.error}</ErrorNote>}
      {state.styled && (
        <div className="grid gap-4 sm:grid-cols-2" role="status">
          <Sheet className="space-y-3"><h3 className="text-lg text-soft">A general question</h3><RichText text={state.plain.question} /></Sheet>
          <Sheet className="space-y-3 !border-2 !border-pen"><h3 className="text-lg">In your lecturer’s style</h3><RichText text={state.styled.question} /><WhyThis question={state.styled} /></Sheet>
          <Origin origin={state.origin} />
        </div>
      )}
    </section>
  )
}

export function WhyThis({ question }) {
  if (!question.styleReason) return null
  return (
    <details>
      <summary className="min-h-11 py-2 font-bold text-pen">Why this question?</summary>
      <p>{question.styleReason}</p>
      {question.matchedQuestion && <blockquote className="mt-2 whitespace-pre-line border-l-4 border-rule pl-3"><span className="block font-bold">From the past questions:</span>{question.matchedQuestion}</blockquote>}
    </details>
  )
}

export default function Style({ course, adding = false }) {
  const { change } = useStore()
  const sample = course.id === 'sample'
  const [text, setText] = useState(course.pastQuestions)
  const [editing, setEditing] = useState(!course.style || (adding && !sample))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  // Pictures wait here until the questions are saved, so cancelling leaves nothing behind.
  const pending = useRef(new Map())
  const pictures = picturesIn(text)

  async function learn() {
    setBusy(true)
    setError('')
    try {
      const style = await callApi('style', { text })
      const results = await Promise.all(pictures.filter((id) => pending.current.has(id)).map((id) => savePicture(id, pending.current.get(id)).catch((err) => { console.error(err); return null })))
      setWarning(results.includes(null) ? 'Some page pictures could not be saved, so those questions show their drawings in words.' : results.includes('device') ? 'The page pictures could not be saved to your account, so they show on this device only, until you log out.' : '')
      change('style', { courseId: course.id, text, style })
      setEditing(false)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-6 pt-4">
      <StepHeading>{editing && course.style ? 'Add more past questions' : 'Your lecturer’s style'}</StepHeading>
      {busy ? <Loading>Reading the questions and labelling each one…</Loading> : editing || !course.style ? (
        <>
          {sample ? (
            <Sheet><h2 className="mb-3 text-xl">Past questions in this sample</h2><div className="space-y-4">{parsePast(course.pastQuestions).pages.map((p, i) => <div key={i} className="space-y-3"><p className="whitespace-pre-line">{p.body.replace(/\s*\[Figure \d+\]/g, '')}</p>{p.picture && <PagePictures ids={[p.picture]} />}</div>)}</div></Sheet>
          ) : (
            <TextSource label="Past questions" hint="One after another. Five or more gives a clearer picture." value={text} onChange={setText} limit={60_000} onPictures={(found) => found.forEach((blob, id) => pending.current.set(id, blob))} />
          )}
          {course.style && !sample && <p>The questions you already added are in the box. New ones from a PDF or photos go after them, and you can type or paste too.</p>}
          {!sample && pictures.length > 0 && <section className="space-y-2"><h2 className="text-xl">Page pictures we’re keeping</h2><PagePictures small ids={pictures} pending={pending.current} /><p className="text-soft">Leave the [[Page picture]] lines in the box. They link each question to its page.</p></section>}
          {error && <ErrorNote onRetry={learn}>{error}</ErrorNote>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={text.trim().length < 15} onClick={learn}>{course.style ? 'Save the questions' : 'Find the style'}</Button>
            {course.style && <Button kind="quiet" onClick={() => { setText(course.pastQuestions); setEditing(false) }}>Cancel</Button>}
          </div>
        </>
      ) : (
        <>
          {warning && <ErrorNote>{warning}</ErrorNote>}
          <StyleCard style={course.style} />
          {!sample && <Button kind="secondary" onClick={() => setEditing(true)}>Add more past questions</Button>}
          {course.topics.length > 0 && <Sheet className="space-y-3"><h2 className="text-xl">Try the real ones</h2><p>Pick a past question and answer it. We mark it and show the correct answer for anything you miss.</p><LinkButton to={`course/${course.id}/past`}>Practise the past questions</LinkButton></Sheet>}
          {course.topics.length > 0 && <Compare course={course} />}
        </>
      )}
      <p className="text-soft">This is practice in your lecturer’s style. It does not predict what will come up.</p>
      <LinkButton kind="secondary" to={`course/${course.id}`}>Back to the course</LinkButton>
    </div>
  )
}
