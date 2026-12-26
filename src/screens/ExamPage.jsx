import { useRef, useState } from 'react'
import { pickTopics, rulesFor } from '../lib/engine.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import Exam from '../ui/Exam.jsx'
import { LinkButton } from '../ui/ui.jsx'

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
  if (!topics.length) return <LinkButton to={`course/${course.id}`}>Add notes first</LinkButton>

  function finish() {
    if (attempts.current.length) {
      change('session', { courseId: course.id, session: { id: crypto.randomUUID(), startedAt: startedAt.current, endedAt: new Date().toISOString(), summary: { kind: 'exam' }, attempts: attempts.current, adaptations: [] } })
    }
    go(`course/${course.id}`)
  }
  return (
    <div className="pt-4">
      <Exam course={course} topics={topics} count={Math.max(2, rules.examCount)} offerTimer offerStyle intro="Answer in your own words. Hints are there whenever you want one." doneLabel="Back to the course"
        onAttempt={(a) => {
          attempts.current.push(a)
          if (a.correct === false) change('topicStatus', { courseId: course.id, topicId: a.topicId, status: 'shaky' })
        }} onDone={finish} />
    </div>
  )
}
