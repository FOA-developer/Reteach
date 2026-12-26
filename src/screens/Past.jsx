import { useState } from 'react'
import { callApi } from '../lib/api.js'
import { useStore } from '../lib/store.jsx'
import { Question } from '../ui/Exam.jsx'
import { ErrorNote, LinkButton, Loading, StepHeading } from '../ui/ui.jsx'

export default function Past({ course }) {
  const { change } = useStore()
  const [state, setState] = useState({ phase: 'list' })
  const [done, setDone] = useState([])
  const base = `course/${course.id}`
  const questions = course.style?.questions ?? []

  async function open(index) {
    setState({ phase: 'loading' })
    try {
      const question = await callApi('past', { question: questions[index].text, topics: course.topics.slice(0, 80).map((t) => ({ id: t.id, title: t.title, sourceText: t.sourceText })) })
      setState({ phase: 'question', index, question, startedAt: new Date().toISOString() })
    } catch (err) { setState({ phase: 'list', error: err.message }) }
  }
  function record(attempt) {
    if (attempt.correct === false) change('topicStatus', { courseId: course.id, topicId: attempt.topicId, status: 'shaky' })
    change('session', { courseId: course.id, session: { id: crypto.randomUUID(), startedAt: state.startedAt, endedAt: new Date().toISOString(), summary: { kind: 'past' }, attempts: [attempt], adaptations: [] } })
    setDone((d) => [...d, state.index])
  }

  if (!questions.length || !course.topics.length) {
    return <div className="space-y-4 pt-6"><StepHeading>{course.topics.length ? 'Add past questions first' : 'Add your notes first'}</StepHeading><LinkButton to={`${base}/${course.topics.length ? 'style' : 'material'}`}>{course.topics.length ? 'Add past questions' : 'Add notes'}</LinkButton></div>
  }
  if (state.phase === 'loading') return <Loading>Finding the answer points in your notes…</Loading>
  if (state.phase === 'question') {
    return <div className="pt-4"><Question course={course} question={state.question} label={`Past question ${state.index + 1} of ${questions.length}`} doneLabel="Pick another" offerTimer onAttempt={record} onNext={() => setState({ phase: 'list' })} /></div>
  }
  return (
    <div className="space-y-5 pt-4">
      <StepHeading>Practise the past questions</StepHeading>
      <p>Pick one to answer. Feedback comes only from your own notes, not an official marking guide.</p>
      {state.error && <ErrorNote>{state.error}</ErrorNote>}
      <ol className="divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-sheet">
        {questions.map((q, i) => (
          <li key={i}><button type="button" onClick={() => open(i)} className="block w-full px-5 py-4 text-left -outline-offset-3 hover:bg-wash"><span className="whitespace-pre-line">{q.text}</span>{done.includes(i) && <span className="block font-bold">✓ Tried</span>}</button></li>
        ))}
      </ol>
      <LinkButton kind="secondary" to={base}>Back to the course</LinkButton>
    </div>
  )
}
