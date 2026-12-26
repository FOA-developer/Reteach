import { useRef, useState } from 'react'
import { pickTopics, rulesFor } from '../lib/engine.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import Exam from '../ui/Exam.jsx'
import { Button, LinkButton, Sheet, StepHeading } from '../ui/ui.jsx'

export default function ExamPage({ course }) {
  const { profile, change } = useStore()
  const rules = rulesFor(profile)
  const attempts = useRef([])
  const startedAt = useRef(new Date().toISOString())
  // Fixed for this visit, so marking one answer doesn't reshuffle the rest.
  const [topics] = useState(() => {
    const seen = course.topics.filter((t) => t.status !== 'not_started')
    return pickTopics(seen.length ? seen : course.topics, 3)
  })
  const real = course.style?.questions.length ?? 0
  const [choosing, setChoosing] = useState(real > 0)
  if (!topics.length) return <LinkButton to={`course/${course.id}`}>Add notes first</LinkButton>

  function finish() {
    if (attempts.current.length) {
      change('session', { courseId: course.id, session: { id: crypto.randomUUID(), startedAt: startedAt.current, endedAt: new Date().toISOString(), summary: { kind: 'exam' }, attempts: attempts.current, adaptations: [] } })
    }
    go(`course/${course.id}`)
  }
  if (choosing) {
    return (
      <div className="space-y-5 pt-4">
        <StepHeading>Exam practice</StepHeading>
        <Sheet className="space-y-3"><h2 className="text-xl">The real past questions</h2><p>Answer the exact {real === 1 ? 'question' : `${real} questions`} you uploaded. We mark your answer and show the correct one for anything you miss.</p><LinkButton to={`course/${course.id}/past`}>Practise the real ones</LinkButton></Sheet>
        <Sheet className="space-y-3"><h2 className="text-xl">New questions in your lecturer’s style</h2><p>Fresh questions on what you’ve studied, asked the way your lecturer asks.</p><Button onClick={() => setChoosing(false)}>Practise new ones</Button></Sheet>
        <LinkButton kind="quiet" className="!px-0" to={`course/${course.id}`}>Back to the course</LinkButton>
      </div>
    )
  }
  return (
    <div className="pt-4">
      <Exam course={course} topics={topics} count={Math.max(2, rules.examCount)} offerTimer offerStyle intro="Answer in your own words. Hints are there whenever you want one." doneLabel="Back to the course"
        onAttempt={(a) => {
          attempts.current.push(a)
          if (a.correct === false) change('topicStatus', { courseId: course.id, topicId: a.topicId, status: 'shaky', progress: course.topics.find((t) => t.id === a.topicId).progress })
        }} onDone={finish} />
    </div>
  )
}
