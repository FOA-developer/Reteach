import { useEffect, useRef, useState } from 'react'
import { callApi } from '../lib/api.js'
import { materialFor, segmentsOf } from '../lib/engine.js'
import { WhyThis } from '../screens/Style.jsx'
import { QuestionPictures } from './Picture.jsx'
import { SourceLink } from './Source.jsx'
import { Button, ErrorNote, Field, inputClass, LinkButton, Loading, Origin, QuestionText, RichText, Sheet, StepHeading } from './ui.jsx'

function Timer() {
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(start)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.floor((now - start) / 1000)
  return <p className="font-bold tabular-nums">Time so far: {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</p>
}

export function Question({ course, question, number, total, offerTimer, onAttempt, onNext, label, doneLabel, studyLink = false }) {
  // A question can draw on several topics, so hints and marking see all of them.
  const sources = question.topicIds.map((id) => course.topics.find((t) => t.id === id)).filter(Boolean).slice(0, 5)
  const topic = sources[0]
  const [answer, setAnswer] = useState('')
  const [hints, setHints] = useState([])
  const [model, setModel] = useState('')
  const [result, setResult] = useState(null)
  const [ticks, setTicks] = useState([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(null)
  const [timing, setTiming] = useState(false)
  const shownAt = useRef(Date.now())
  const recorded = useRef(false)

  const coach = (hintLevel) => callApi('coach', { question: question.question, markingPoints: question.markingPoints, answer, hintLevel, sources: sources.map((t) => ({ heading: t.sourceHeading, text: t.sourceText })) })
  // Every try records once. The share of points made is worked out here, not by the AI.
  function record(hitCount) {
    if (recorded.current) return
    recorded.current = true
    onAttempt({ topicId: topic.id, question: question.question, answer, correct: hitCount === null ? null : hitCount / question.markingPoints.length >= 0.5, hit: hitCount ?? undefined, total: hitCount === null ? undefined : question.markingPoints.length, hints: hints.length, seconds: Math.round((Date.now() - shownAt.current) / 1000) })
  }
  async function run(label, work) {
    setBusy(label)
    setError(null)
    try { await work() } catch (err) { setError({ message: err.message, retry: () => run(label, work) }) } finally { setBusy('') }
  }
  const help = () => run('hint', async () => { const { hint } = await coach(hints.length + 1); setHints((h) => [...h, hint]) })
  const showMe = () => run('model', async () => setModel((await coach(4)).hint))
  async function mark() {
    let missed = false
    await run('mark', async () => {
      const r = await coach(0)
      setResult(r)
      if (!r.selfCheck) record(r.pointsHit.length)
      missed = r.pointsMissed.length > 0
    })
    // Anything missed brings up the correct answer without having to ask.
    if (missed && !model) await showMe()
  }
  function tryAgain() {
    setAnswer(''); setResult(null); setModel(''); setTicks([]); setError(null)
    recorded.current = false
    shownAt.current = Date.now()
  }
  function next() {
    if (result?.selfCheck) record(ticks.length)
    else if (!result && answer.trim()) record(null)
    onNext()
  }

  return (
    <div className="space-y-5">
      <p className="font-bold text-soft">{label ?? `Exam practice, question ${number} of ${total}`}</p>
      <Sheet className="space-y-3">
        <QuestionText text={question.shown ?? question.question} />
        <QuestionPictures question={question} />
        {question.marks && <p className="text-soft">Worth {question.marks} marks</p>}
        <WhyThis question={question} />
      </Sheet>
      {offerTimer && (timing ? <Timer /> : !result && <Button kind="quiet" className="!px-0" onClick={() => setTiming(true)}>Time myself</Button>)}
      {hints.length > 0 && <ol className="space-y-2" aria-label="Hints">{hints.map((h, i) => <li key={i} className="rounded-md border border-rule bg-wash p-4"><span className="font-bold">Hint {i + 1}: </span>{h}</li>)}</ol>}
      <Field label="Your answer" hint="Rough notes are fine"><textarea className={`${inputClass} min-h-40`} maxLength={6000} value={answer} readOnly={Boolean(result)} onChange={(e) => setAnswer(e.target.value)} /></Field>
      {error && <ErrorNote onRetry={error.retry}>{error.message}</ErrorNote>}
      {!result && (
        <div className="flex flex-wrap gap-3">
          <Button disabled={Boolean(busy) || !answer.trim()} onClick={mark}>{busy === 'mark' ? 'Reading your answer…' : 'Check my answer'}</Button>
          {hints.length < 3 && <Button kind="secondary" disabled={Boolean(busy)} onClick={help}>{busy === 'hint' ? 'Getting a hint…' : hints.length ? 'Another hint' : 'Help me start'}</Button>}
        </div>
      )}
      {result && (
        <Sheet className="space-y-4">
          <div role="status">
            {result.selfCheck
              ? <p className="text-lg">Live AI isn’t on, so check this one yourself. Tick each point your answer makes.</p>
              : <><p className="font-display text-xl font-bold">You made {result.pointsHit.length} of {question.markingPoints.length} points.</p>{question.marks && <p>That’s about {Math.round((question.marks * result.pointsHit.length) / question.markingPoints.length)} of {question.marks} marks. This is our estimate.</p>}<p className="mt-2">{result.feedback}</p></>}
          </div>
          {result.selfCheck ? (
            <div className="grid gap-2">{question.markingPoints.map((p, i) => <label key={i} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-pen" checked={ticks.includes(i)} onChange={() => setTicks((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))} />{p}</label>)}</div>
          ) : (
            <ul className="space-y-2">
              {result.pointsHit.map((p) => <li key={p}><span className="font-bold">✓ You said:</span> {p}</li>)}
              {result.pointsMissed.map((p) => <li key={p}><span className="font-bold">+ To add:</span> {p}</li>)}
            </ul>
          )}
        </Sheet>
      )}
      {(result || model) && <div className="space-y-1"><p className="font-bold">Check it in your notes</p>{sources.map((t) => <div key={t.id}><SourceLink material={materialFor(course, t)} segments={segmentsOf(t)} heading={t.sourceHeading} /></div>)}</div>}
      {busy === 'model' && result && <Loading>Writing the correct answer…</Loading>}
      {model && <Sheet><h2 className="mb-2 text-lg">{result?.pointsMissed.length ? 'The correct answer, from your notes' : 'One good answer'}</h2><RichText text={model} /></Sheet>}
      <div className="flex flex-wrap gap-3">
        {result && <Button onClick={next}>{doneLabel ?? (number < total ? 'Next question' : 'Finish practice')}</Button>}
        {result && (result.selfCheck || result.pointsMissed.length > 0) && <Button kind="secondary" disabled={Boolean(busy)} onClick={tryAgain}>Try it again</Button>}
        {studyLink && result?.pointsMissed.length > 0 && <LinkButton kind="quiet" to={`course/${course.id}/session/${topic.id}`}>Study this topic</LinkButton>}
        {!model && <Button kind="quiet" disabled={Boolean(busy)} onClick={showMe}>{busy === 'model' ? 'Writing it…' : result ? 'See a full answer' : 'Show me'}</Button>}
        {!result && <Button kind="quiet" onClick={next}>Skip this one</Button>}
      </div>
    </div>
  )
}

export default function Exam({ course, topics, count, offerTimer, intro, offerStyle = false, onAttempt, onDone, doneLabel }) {
  const [state, setState] = useState({ phase: 'intro' })
  const [index, setIndex] = useState(0)
  async function load() {
    setState({ phase: 'loading' })
    try {
      const { questions, origin } = await callApi('questions', { topics: topics.slice(0, 5).map((t) => ({ id: t.id, title: t.title, sourceText: t.sourceText })), style: course.style, count })
      setState({ phase: 'ready', questions, origin })
    } catch (err) { setState({ phase: 'error', message: err.message }) }
  }
  if (state.phase === 'loading') return <Loading>Writing your practice…</Loading>
  if (state.phase !== 'ready') {
    return (
      <div className="space-y-5">
        <StepHeading>{course.style ? 'Practice in your lecturer’s style' : 'Exam practice'}</StepHeading>
        <p className="text-lg">{intro}</p>
        {!course.style && offerStyle && <p>These will be general questions. <a className="font-bold text-pen underline underline-offset-4" href={`#/course/${course.id}/style`}>Add your lecturer’s style</a> to change that.</p>}
        {state.phase === 'error' && <ErrorNote>{state.message}</ErrorNote>}
        <div className="flex flex-wrap gap-3"><Button onClick={load}>{state.phase === 'error' ? 'Try again' : 'Start practice'}</Button><Button kind="quiet" onClick={onDone}>{doneLabel}</Button></div>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <Question key={index} course={course} question={state.questions[index]} number={index + 1} total={state.questions.length} offerTimer={offerTimer} onAttempt={onAttempt} onNext={() => (index + 1 < state.questions.length ? setIndex(index + 1) : onDone())} />
      <Origin origin={state.origin} />
    </div>
  )
}
