import { useState } from 'react'
import { closestTopics, figureText, squash } from '../../shared/source.js'
import { callApi } from '../lib/api.js'
import { useStore } from '../lib/store.jsx'
import { Question } from '../ui/Exam.jsx'
import { Button, ErrorNote, Inline, LinkButton, Loading, StepHeading } from '../ui/ui.jsx'

// The latest result for each question, from the saved sessions.
export function pastResults(course) {
  const results = new Map()
  for (const { summary } of course.sessions) if (summary.kind === 'past' && summary.question) results.set(squash(summary.question), summary)
  return (question) => results.get(squash(question.text)) ?? null
}

export default function Past({ course }) {
  const { change } = useStore()
  const [state, setState] = useState({ phase: 'list' })
  const base = `course/${course.id}`
  const questions = course.style?.questions ?? []
  const resultOf = pastResults(course)
  const correct = questions.filter((q) => resultOf(q)?.correct).length

  // "run" means going through them in order, not just answering one.
  async function open(index, run = false) {
    if (index >= questions.length) return setState({ phase: 'list', finished: true })
    setState({ phase: 'loading' })
    // The AI gets each drawing in words. The student sees the page itself.
    const { text, figures = [], pictures = [] } = questions[index]
    const full = [text, ...figures.map(figureText)].join('\n\n').slice(0, 9000)
    try {
      const found = await callApi('past', { question: full, topics: closestTopics(full, course.topics, 12).map((t) => ({ id: t.id, title: t.title, sourceText: t.sourceText })) })
      const question = { ...found, shown: text, figures, pictures }
      setState({ phase: 'question', index, run, question, startedAt: new Date().toISOString() })
    } catch (err) { setState({ phase: 'problem', index, run, error: err.message }) }
  }
  const leave = () => (state.run ? open(state.index + 1, true) : setState({ phase: 'list' }))
  function record(attempt) {
    if (attempt.correct === false) change('topicStatus', { courseId: course.id, topicId: attempt.topicId, status: 'shaky', progress: course.topics.find((t) => t.id === attempt.topicId).progress })
    const { text } = questions[state.index]
    change('session', { courseId: course.id, session: { id: crypto.randomUUID(), startedAt: state.startedAt, endedAt: new Date().toISOString(), summary: { kind: 'past', question: text, correct: attempt.correct, hit: attempt.hit, total: attempt.total }, attempts: [attempt], adaptations: [] } })
  }

  if (!questions.length || !course.topics.length) {
    return <div className="space-y-4 pt-6"><StepHeading>{course.topics.length ? 'Add past questions first' : 'Add your notes first'}</StepHeading><LinkButton to={`${base}/${course.topics.length ? 'style' : 'material'}`}>{course.topics.length ? 'Add past questions' : 'Add notes'}</LinkButton></div>
  }
  if (state.phase === 'loading') return <Loading>Finding the answer points in your notes…</Loading>
  const label = `Past question ${state.index + 1} of ${questions.length}`
  const last = state.index + 1 >= questions.length
  if (state.phase === 'problem') {
    return (
      <div className="space-y-5 pt-4">
        <p className="font-bold text-soft">{label}</p>
        <StepHeading className="!text-xl whitespace-pre-line">{questions[state.index].text}</StepHeading>
        <ErrorNote onRetry={() => open(state.index, state.run)}>{state.error}</ErrorNote>
        <div className="flex flex-wrap gap-3">{state.run && <Button onClick={leave}>{last ? 'Finish' : 'Next question'}</Button>}<Button kind="secondary" onClick={() => setState({ phase: 'list' })}>Back to the list</Button></div>
      </div>
    )
  }
  if (state.phase === 'question') {
    return (
      <div className="space-y-4 pt-4">
        <Question key={state.startedAt} course={course} question={state.question} label={label} doneLabel={state.run ? (last ? 'Finish' : 'Next question') : 'Back to the list'} offerTimer studyLink onAttempt={record} onNext={leave} />
        {state.run && <Button kind="quiet" className="!px-0" onClick={() => setState({ phase: 'list' })}>Stop here</Button>}
      </div>
    )
  }
  const tried = questions.filter((q) => resultOf(q)).length
  const next = questions.findIndex((q) => !resultOf(q)?.correct)
  return (
    <div className="space-y-5 pt-4">
      <StepHeading>{state.finished ? 'That’s all of them' : 'Your real past questions'}</StepHeading>
      <p>These are the exact questions you uploaded. Answer in your own words, and we’ll mark it against your notes and show you the correct answer for anything you miss.</p>
      {tried > 0 && <p role="status" className="text-lg font-bold">{correct} of {questions.length} answered well so far.</p>}
      <Button onClick={() => open(Math.max(0, next), true)}>{!tried ? 'Start from the first' : next < 0 ? 'Go through them again' : `Carry on from question ${next + 1}`}</Button>
      {course.id !== 'sample' && <div><LinkButton kind="secondary" to={`${base}/style/add`}>Add more past questions</LinkButton></div>}
      <h2 className="text-xl">Or pick one</h2>
      <ol className="divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-sheet">
        {questions.map((q, i) => {
          const r = resultOf(q)
          return (
            <li key={i}>
              <button type="button" onClick={() => open(i)} className="block w-full px-5 py-4 text-left -outline-offset-3 hover:bg-wash">
                <span className="whitespace-pre-line break-words"><Inline text={q.text} /></span>
                {q.figures?.length > 0 && <span className="mt-1 block text-soft">With its drawing</span>}
                {r && <span className="mt-1 block font-bold">{r.correct ? '● Answered well' : r.correct === false ? '◐ Go again' : '✓ Tried'}{r.total ? `, ${r.hit} of ${r.total} points` : ''}</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="text-soft">Marks here are our estimate from your notes, not your lecturer’s official marking guide.</p>
      <LinkButton kind="secondary" to={base}>Back to the course</LinkButton>
    </div>
  )
}
