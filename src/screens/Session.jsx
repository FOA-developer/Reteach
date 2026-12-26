import { useEffect, useRef, useState } from 'react'
import { isFigure } from '../../shared/source.js'
import { callApi } from '../lib/api.js'
import { cardTitle, decide, describeRules, firstMethod, groupTopics, materialFor, METHOD_NAMES, nextMethod, pickCards, recordCard, rulesFor, segmentsOf } from '../lib/engine.js'
import { buildPlan } from '../lib/plan.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import Exam from '../ui/Exam.jsx'
import { SourceLink, SourcePage } from '../ui/Source.jsx'
import { Button, ErrorNote, Inline, inputClass, LinkButton, Loading, Origin, QuestionText, RichText, Sheet, StatusBadge, StepHeading } from '../ui/ui.jsx'
import { dayName } from './Course.jsx'

const IDLE_MS = 90_000

function useIdle(active, onIdle) {
  const callback = useRef(onIdle)
  callback.current = onIdle
  useEffect(() => {
    if (!active) return
    let timer
    const reset = () => { clearTimeout(timer); timer = setTimeout(() => callback.current(), IDLE_MS) }
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)) }
  }, [active])
}

function StillWithMe({ onCarryOn, onLost, onBreak }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog ref={ref} aria-labelledby="still" onCancel={(e) => { e.preventDefault(); onCarryOn() }} className="m-auto w-[min(92vw,26rem)] rounded-lg bg-sheet p-6 text-ink backdrop:bg-ink/50">
      <h2 id="still" className="text-2xl">Still with me?</h2>
      <p className="mt-2">No rush. What would help?</p>
      <div className="mt-5 grid gap-3">
        <Button onClick={onCarryOn}>Carry on</Button>
        <Button kind="secondary" onClick={onLost}>I’m lost</Button>
        <Button kind="secondary" onClick={onBreak}>Take a break</Button>
      </div>
    </dialog>
  )
}

function Changed({ reason, before, after }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-3">
      <p role="status" className="text-lg font-bold"><span className="highlight">{reason}</span></p>
      {before && <Button kind="quiet" className="!px-0" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide what changed' : 'See what changed'}</Button>}
      {open && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[['Before', before], ['Now', after]].map(([label, l]) => (
            <div key={label} className="rounded-md border border-rule bg-wash p-4"><p className="mb-2 font-bold">{label}: {METHOD_NAMES[l.method].toLowerCase()}</p><RichText text={l.card} className="!text-base" /></div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Session({ course, topicId }) {
  const { profile, change } = useStore()
  // The rules and topics are fixed when the session opens.
  const [rules] = useState(() => rulesFor(profile))
  const [queue, setQueue] = useState(() => {
    // The address can name one topic, or "m:" and one material. Otherwise the whole course.
    const one = course.topics.find((t) => t.id === topicId)
    const group = topicId?.startsWith('m:') && groupTopics(course).find((g) => g.material.id === topicId.slice(2))
    const cards = one ? pickCards([one], 8) : pickCards(group ? group.topics : course.topics, rules.cardsPerSession)
    return cards.map((c) => ({ ...c, revisit: false }))
  })
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState('start')
  const [resumePhase, setResumePhase] = useState(null)
  const [lesson, setLesson] = useState(null)
  const [before, setBefore] = useState(null)
  const [reason, setReason] = useState('')
  const [wrongCount, setWrongCount] = useState(0)
  const [hintsShown, setHintsShown] = useState(0)
  const [picked, setPicked] = useState(null)
  const [recalled, setRecalled] = useState('')
  const [recallOpen, setRecallOpen] = useState(false)
  const [improved, setImproved] = useState(false)
  const [error, setError] = useState(null)
  const [askIdle, setAskIdle] = useState(false)

  const history = useRef({}) // card key -> { methods, questions }
  const log = useRef({ attempts: [], adaptations: [], startedAt: null, statuses: {}, cards: {}, done: 0, lastBreak: 0 })
  const shownAt = useRef(0)
  const request = useRef(0)
  const saved = useRef(false)

  const item = queue[index]
  const topic = item?.topic
  const keyOf = (entry) => `${entry.topic.id}:${entry.card}`
  const material = topic && materialFor(course, topic)
  const title = item && cardTitle(topic, item.card)
  const sources = lesson && topic ? lesson.usedSegments.map((i) => segmentsOf(topic)[i]).filter(Boolean) : []
  const figurePage = material?.kind === 'pdf' ? sources.find((s) => s.page && isFigure(s.text))?.page : null
  const teaching = ['card', 'recall', 'check'].includes(phase)
  useIdle(teaching && !askIdle, () => setAskIdle(true))
  useEffect(() => () => { request.current++ }, [])

  // Saves one card's result. The topic's status is worked out from all its cards.
  function mark(entry, ok) {
    const latest = course.topics.find((t) => t.id === entry.topic.id)
    const result = recordCard(latest, entry.card, ok)
    log.current.cards[keyOf(entry)] = { title: cardTitle(latest, entry.card), ok }
    log.current.statuses[latest.id] = result.status
    change('topicStatus', { courseId: course.id, topicId: latest.id, ...result })
  }

  async function teach(entry, method, old = null, why = '') {
    const mine = ++request.current
    const past = (history.current[keyOf(entry)] ??= { methods: [], questions: [] })
    setPhase('loading')
    setError(null)
    setReason(why)
    setBefore(old)
    try {
      const next = await callApi('teach', {
        topic: { title: entry.topic.title, sourceHeading: entry.topic.sourceHeading, segments: segmentsOf(entry.topic) },
        focus: entry.topic.parts?.[entry.card] ?? null,
        method, previousMethods: past.methods, previousQuestions: past.questions.map((q) => q.slice(0, 1500)), rules: { maxWords: rules.quickStart && log.current.done === 0 ? Math.min(60, rules.maxWords) : rules.maxWords },
      })
      if (mine !== request.current) return
      past.methods.push(method)
      past.questions.push(next.checkQuestion)
      setLesson(next)
      setHintsShown(0)
      setPicked(null)
      setRecalled('')
      setRecallOpen(false)
      setPhase('card')
    } catch (err) {
      if (mine !== request.current) return
      setError({ message: err.message, retry: () => teach(entry, method, old, why) })
      setPhase('error')
    }
  }

  function startCard(entry) {
    setWrongCount(0)
    setImproved(false)
    const used = history.current[keyOf(entry)]?.methods ?? []
    teach(entry, entry.revisit ? nextMethod(used) ?? 'simpler' : firstMethod(rules))
  }
  function begin() {
    log.current.startedAt = new Date().toISOString()
    log.current.lastBreak = Date.now()
    startCard(queue[0])
  }

  // Every signal goes through decide(), so the app and not the AI picks what happens.
  function respond(signal, extra = {}) {
    setAskIdle(false)
    const result = decide({ signal, used: history.current[keyOf(item)].methods, wrongCount, ...extra })
    if (result.status) mark(item, false)
    log.current.adaptations.push({ topicId: topic.id, topic: title, signal: result.signal, oldMethod: lesson.method, newMethod: result.method, reason: result.reason })
    if (result.action === 'shelve') {
      setReason(result.reason)
      log.current.done++
      setPhase('shelved')
    } else teach(item, result.method, lesson, result.reason)
  }

  function openCheck() {
    shownAt.current = Date.now()
    setPhase('check')
  }
  function submit() {
    const seconds = Math.round((Date.now() - shownAt.current) / 100) / 10
    const correct = picked === lesson.correctIndex
    log.current.attempts.push({ topicId: topic.id, question: lesson.checkQuestion, answer: lesson.options[picked], correct, hints: hintsShown, seconds: Math.round(seconds) })
    if (!correct) {
      setWrongCount(wrongCount + 1)
      return respond('wrong', { wrongCount: wrongCount + 1, seconds })
    }
    setImproved(log.current.cards[keyOf(item)]?.ok === false || Boolean(topic.progress?.missed.includes(item.card)))
    mark(item, true)
    log.current.done++
    setPhase('correct')
  }
  function hint() {
    // Needing a second hint means the idea itself should be broken down.
    if (hintsShown >= 1 && !history.current[keyOf(item)].methods.includes('steps')) return respond('hints')
    setHintsShown(hintsShown + 1)
  }
  function recallResult(missed) {
    if (missed && !item.revisit && !queue.some((q) => q.revisit && keyOf(q) === keyOf(item))) setQueue((q) => [...q, { ...item, revisit: true }])
    openCheck()
  }

  function advance(skipBreak = false) {
    const next = index + 1
    if (next >= queue.length) return setPhase('exam')
    const l = log.current
    const breakDue = (rules.breakAfterCards && l.done % rules.breakAfterCards === 0) || Date.now() - l.lastBreak > profile.focusMinutes * 60_000
    if (breakDue && !skipBreak) { setResumePhase('next'); return setPhase('break') }
    setIndex(next)
    startCard(queue[next])
  }
  function endBreak() {
    log.current.lastBreak = Date.now()
    if (resumePhase === 'next') return advance(true)
    shownAt.current = Date.now()
    setPhase(resumePhase)
  }

  function finish() {
    request.current++
    const l = log.current
    if (!l.attempts.length && !l.adaptations.length) return go(`course/${course.id}`)
    if (!saved.current) {
      saved.current = true
      const titles = (ok) => Object.values(l.cards).filter((c) => c.ok === ok).map((c) => c.title)
      change('session', {
        courseId: course.id,
        session: {
          id: crypto.randomUUID(), startedAt: l.startedAt, endedAt: new Date().toISOString(), attempts: l.attempts, adaptations: l.adaptations,
          summary: { kind: 'study', solid: titles(true), shaky: titles(false), changes: l.adaptations.map(({ topic: t, reason: r }) => ({ topic: t, reason: r })) },
        },
      })
    }
    setPhase('summary')
  }

  if (!queue.length) return <div className="space-y-4 pt-6"><StepHeading>Add notes first</StepHeading><LinkButton to={`course/${course.id}/material`}>Add notes</LinkButton></div>
  if (phase === 'summary') return <Summary course={course} log={log.current} rules={rules} />

  const lines = describeRules(rules)
  const studied = [...new Map(queue.map((q) => [q.topic.id, q.topic])).values()].filter((t) => log.current.statuses[t.id])
  const exitLabel = phase === 'start' ? 'Back to the course' : 'End session'

  return (
    <div className="space-y-6 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="font-bold">{phase === 'start' ? course.name : phase === 'exam' ? 'Last part' : `Idea ${index + 1} of ${queue.length}`}</p>
        <Button kind="quiet" className="!px-0" onClick={() => (phase === 'start' ? go(`course/${course.id}`) : finish())}>{exitLabel}</Button>
      </div>
      {phase !== 'start' && (
        <div role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={phase === 'exam' ? queue.length : index} className="!mt-1 flex gap-1.5">
          {queue.map((_, i) => <span key={i} className={`h-2 flex-1 rounded-sm border border-pen ${phase === 'exam' || i < index || (i === index && ['correct', 'shelved', 'break'].includes(phase)) ? 'bg-pen' : 'bg-sheet'}`} />)}
        </div>
      )}

      {phase === 'start' && (
        <div className="space-y-5">
          <StepHeading>{rules.quickStart ? 'Just read one card' : queue.length === 1 ? cardTitle(queue[0].topic, queue[0].card) : `${queue.length} ideas today`}</StepHeading>
          {rules.quickStart
            ? <p className="text-lg">It takes under two minutes. You can stop after that, and it still counts.</p>
            : queue.length > 1 && <ol className="list-decimal space-y-1 pl-6 text-lg">{queue.map((q) => <li key={keyOf(q)}>{cardTitle(q.topic, q.card)}</li>)}</ol>}
          <Button className="w-full !min-h-16 text-lg sm:w-auto sm:px-10" onClick={begin}>{rules.quickStart ? 'Show me one card' : 'Begin'}</Button>
          {lines.length > 0 && <div className="pt-3"><h2 className="mb-2 text-lg">Set up from what you told us</h2><ul className="list-disc space-y-1 pl-5">{lines.map((l) => <li key={l}>{l}</li>)}</ul></div>}
        </div>
      )}

      {phase === 'loading' && <>{reason && <p role="status" className="text-lg font-bold"><span className="highlight">{reason}</span></p>}<Loading>{reason ? 'Making a new card…' : 'Making your card…'}</Loading></>}
      {phase === 'error' && <ErrorNote onRetry={error.retry}>{error.message}</ErrorNote>}

      {teaching && reason && <Changed key={reason + lesson.card} reason={reason} before={before} after={lesson} />}

      {phase === 'card' && (
        <>
          <Sheet className="space-y-4">
            {title !== topic.title && <p className="!mb-1 font-bold text-soft">{topic.title}</p>}
            <StepHeading key={lesson.card}>{title}</StepHeading>
            {item.revisit && !reason && <p className="text-soft">You missed part of this earlier, so here it is again.</p>}
            <RichText text={lesson.card} />
            {figurePage && <SourcePage key={figurePage} material={material} page={figurePage} segments={sources} />}
            <div className="border-t border-rule pt-2"><SourceLink material={material} segments={sources} heading={lesson.sourceHeading} /></div>
            <Origin origin={lesson.origin} />
          </Sheet>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => (rules.recall ? setPhase('recall') : openCheck())}>I’ve read it</Button>
            <Button kind="secondary" onClick={() => respond('lost')}>I’m lost</Button>
            {rules.offerAnalogy && !history.current[keyOf(item)].methods.includes('analogy') && <Button kind="quiet" onClick={() => respond('analogy')}>Compare it to something</Button>}
          </div>
        </>
      )}

      {phase === 'recall' && (
        <>
          <Sheet className="space-y-4">
            <StepHeading>What do you remember?</StepHeading>
            <p>Without looking back, jot down the main points. A few words are enough.</p>
            <textarea aria-label="What you remember" className={`${inputClass} min-h-28`} maxLength={1000} value={recalled} onChange={(e) => setRecalled(e.target.value)} />
            {recallOpen && <div role="status"><p className="font-bold">The card said:</p><ul className="list-disc pl-5">{lesson.expectedPoints.map((p) => <li key={p}><Inline text={p} /></li>)}</ul></div>}
          </Sheet>
          <div className="flex flex-wrap gap-3">
            {recallOpen ? <><Button onClick={() => recallResult(false)}>I had most of it</Button><Button kind="secondary" onClick={() => recallResult(true)}>I missed some</Button></>
              : <Button onClick={() => setRecallOpen(true)}>Compare with the card</Button>}
            <Button kind={recallOpen ? 'quiet' : 'secondary'} onClick={() => respond('lost')}>I’m lost</Button>
          </div>
        </>
      )}

      {phase === 'check' && (
        <>
          <Sheet className="space-y-5">
            <QuestionText text={lesson.checkQuestion} />
            {figurePage && !rules.recall && <SourceLink material={material} segments={sources} heading={lesson.sourceHeading} />}
            <fieldset className="grid gap-3">
              <legend className="sr-only">Choose one answer</legend>
              {lesson.options.map((o, i) => (
                <label key={o} className={`flex min-h-14 items-center gap-3 rounded-md border-2 px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pen ${picked === i ? 'border-pen font-bold' : 'border-rule hover:border-pen'}`}>
                  <input type="radio" name="answer" className="size-5 shrink-0 accent-pen" checked={picked === i} onChange={() => setPicked(i)} /><span className="min-w-0 break-words"><Inline text={o} /></span>
                </label>
              ))}
            </fieldset>
            {hintsShown > 0 && <div role="status" className="space-y-2">{lesson.hints.slice(0, hintsShown).map((h, i) => <p key={h}><span className="font-bold">Hint {i + 1}:</span> <Inline text={h} /></p>)}</div>}
          </Sheet>
          <div className="flex flex-wrap gap-3">
            <Button disabled={picked === null} onClick={submit}>Check</Button>
            {hintsShown < lesson.hints.length && <Button kind="secondary" onClick={hint}>{hintsShown ? 'Another hint' : 'Give me a hint'}</Button>}
            <Button kind="secondary" onClick={() => respond('lost')}>I’m lost</Button>
          </div>
        </>
      )}

      {phase === 'correct' && (
        <Sheet className="space-y-4">
          <StepHeading>That’s right</StepHeading>
          <p className="text-lg"><Inline text={lesson.options[lesson.correctIndex]} /></p>
          <p className="flex flex-wrap items-center gap-2">{title}: {improved && <><StatusBadge status="shaky" /><span aria-label="is now">→</span></>}<StatusBadge status="solid" /></p>
          {topic.parts?.length > 1 && <p>{topic.title}: <StatusBadge topic={course.topics.find((t) => t.id === topic.id)} /></p>}
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => advance()}>{index + 1 < queue.length ? 'Next idea' : 'Carry on to exam practice'}</Button>
            {rules.quickStart && index === 0 && queue.length > 1 && <Button kind="secondary" onClick={finish}>Stop here for today</Button>}
          </div>
        </Sheet>
      )}

      {phase === 'shelved' && (
        <Sheet className="space-y-4">
          <StepHeading>We’ll come back to this one</StepHeading>
          <p className="text-lg">{reason}</p>
          <p><StatusBadge status="shaky" /></p>
          <Button onClick={() => advance()}>{index + 1 < queue.length ? 'Next idea' : 'Carry on to exam practice'}</Button>
        </Sheet>
      )}

      {phase === 'break' && (
        <Sheet className="space-y-4">
          <StepHeading>Time for a short break</StepHeading>
          <p className="text-lg">Stand up, stretch, get some water. Your place is saved here for as long as this page is open.</p>
          <div className="flex flex-wrap gap-3"><Button onClick={endBreak}>I’m back</Button><Button kind="secondary" onClick={finish}>Stop here for today</Button></div>
        </Sheet>
      )}

      {phase === 'exam' && (
        <Exam course={course} topics={studied} count={rules.examCount} offerTimer={rules.timer} intro={rules.examCount > 1 ? 'A few exam questions on what you just studied.' : 'One exam question on what you just studied.'} doneLabel="Go to my summary"
          onAttempt={(a) => { log.current.attempts.push(a); if (a.correct === false) change('topicStatus', { courseId: course.id, topicId: a.topicId, status: 'shaky', progress: course.topics.find((t) => t.id === a.topicId).progress }) }} onDone={finish} />
      )}

      {askIdle && <StillWithMe onCarryOn={() => setAskIdle(false)} onLost={() => respond('lost')} onBreak={() => { setAskIdle(false); setResumePhase(phase); setPhase('break') }} />}
    </div>
  )
}

function Summary({ course, log, rules }) {
  const by = (ok) => Object.entries(log.cards).filter(([, c]) => c.ok === ok)
  const solid = by(true)
  const shaky = by(false)
  // Today is done, so look for what comes after it.
  const next = buildPlan(course).days.find((d) => dayName(d.date) !== 'Today') ?? null
  const setup = describeRules(rules)
  return (
    <div className="space-y-7 pt-4">
      <StepHeading>Session done</StepHeading>
      <div className="grid gap-4 sm:grid-cols-2">
        {[['Solid now', solid, 'Nothing solid yet, and that’s fine.'], ['To go again', shaky, 'Nothing shaky from today.']].map(([title, list, none]) => (
          <Sheet key={title}><h2 className="mb-2 text-xl">{title}</h2>{list.length ? <ul className="space-y-1">{list.map(([key, c]) => <li key={key}>{c.title}</li>)}</ul> : <p>{none}</p>}</Sheet>
        ))}
      </div>
      <Sheet className="space-y-3">
        <h2 className="text-xl">What we changed for you today</h2>
        {log.adaptations.length ? (
          <ul className="space-y-3">{log.adaptations.map((a, i) => <li key={i}><span className="font-bold">{a.topic}:</span> {a.newMethod ? `${METHOD_NAMES[a.oldMethod]} → ${METHOD_NAMES[a.newMethod].toLowerCase()}. ` : ''}{a.reason}</li>)}</ul>
        ) : <p>The first explanations worked, so we left them alone.</p>}
        {setup.length > 0 && <p className="text-soft">From your answers: {setup.map((s) => s[0].toLowerCase() + s.slice(1)).join('; ')}.</p>}
      </Sheet>
      {next && <Sheet><h2 className="mb-2 text-xl">What’s next</h2><p>{dayName(next.date)}: {next.items.map((i) => i.title).join(', ')}</p></Sheet>}
      <LinkButton to={`course/${course.id}`}>Back to the course</LinkButton>
    </div>
  )
}
