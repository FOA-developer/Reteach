import { useState } from 'react'
import { groupTopics, styleSummary } from '../lib/engine.js'
import { buildPlan, daysBetween, localDay } from '../lib/plan.js'
import { go } from '../lib/router.js'
import { pagesOf } from '../../shared/source.js'
import { useStore } from '../lib/store.jsx'
import { isActive, useUploads } from '../lib/uploads.jsx'
import { Button, LinkButton, Sheet, StatusBadge } from '../ui/ui.jsx'
import { SourceViewer } from '../ui/Source.jsx'
import { CourseFields } from './Courses.jsx'

export function dayName(day, today = localDay()) {
  const gap = daysBetween(today, day)
  if (gap === 0) return 'Today'
  if (gap === 1) return 'Tomorrow'
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
}

function Plan({ course }) {
  const [all, setAll] = useState(false)
  const plan = buildPlan(course)
  if (plan.examPassed) return <p>The exam date has passed. Set a new date below to plan again.</p>
  const days = all ? plan.days : plan.days.slice(0, 4)
  return (
    <div className="space-y-4">
      {plan.tight && <p>There are more topics than time before the exam. Shaky topics come first. Adding a few minutes a day would fit more in.</p>}
      <ol className="space-y-4">
        {days.map((d) => (
          <li key={d.date} className="grid gap-x-6 sm:grid-cols-[11rem_1fr]">
            <span className="font-bold">{dayName(d.date)}</span>
            <ul>{d.items.map((i) => <li key={i.topicId}>{i.kind}: {i.title} <span className="text-soft">({i.minutes} min)</span></li>)}</ul>
          </li>
        ))}
      </ol>
      {plan.days.length > 4 && <Button kind="quiet" className="!px-0" onClick={() => setAll(!all)}>{all ? 'Show fewer days' : `Show all ${plan.days.length} days`}</Button>}
      <p className="text-soft">Miss a day and the plan simply moves forward.</p>
    </div>
  )
}

function EditCourse({ course }) {
  const { change, resetSample } = useStore()
  const [draft, setDraft] = useState({ name: course.name, examDate: course.examDate, minutesPerDay: course.minutesPerDay })
  const [confirming, setConfirming] = useState(false)
  const [saved, setSaved] = useState(false)
  const sample = course.id === 'sample'
  return (
    <details className="rounded-lg border border-rule bg-sheet px-5 py-3">
      <summary className="min-h-11 py-2 font-bold">Exam date and course details</summary>
      <form className="space-y-5 py-4" onSubmit={(e) => { e.preventDefault(); change('editCourse', { id: course.id, ...draft, name: draft.name.trim() || course.name }); setSaved(true) }}>
        <CourseFields draft={draft} set={(part) => { setSaved(false); setDraft((d) => ({ ...d, ...part })) }} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">Save</Button>
          <span role="status">{saved && 'Saved'}</span>
        </div>
        {confirming ? (
          <div className="space-y-3 rounded-md border-2 border-ink p-4">
            <p>{sample ? 'This clears your progress in the sample course.' : 'This removes the course, its notes and its progress for good.'}</p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => { if (sample) { resetSample(); setConfirming(false) } else { change('removeCourse', { id: course.id }); go('courses') } }}>{sample ? 'Start again' : 'Remove it'}</Button>
              <Button kind="secondary" onClick={() => setConfirming(false)}>Keep it</Button>
            </div>
          </div>
        ) : <Button kind="quiet" className="!px-0" onClick={() => setConfirming(true)}>{sample ? 'Start the sample again' : 'Remove this course'}</Button>}
      </form>
    </details>
  )
}

// Topics sit under the file they came from, so students can see where they are in it.
function Materials({ course }) {
  const { change } = useStore()
  const uploads = useUploads()
  const groups = groupTopics(course)
  const [reading, setReading] = useState(null)
  const [removing, setRemoving] = useState(null)
  const base = `course/${course.id}`
  const sample = course.id === 'sample'
  // Open the first one that still has work in it.
  const [current] = useState(() => (groups.find((g) => g.topics.some((t) => t.status !== 'solid')) ?? groups[0])?.material.id)
  return (
    <section className="space-y-3">
      <h2 className="text-2xl">Your material</h2>
      {groups.map(({ material, topics }) => {
        const solid = topics.filter((t) => t.status === 'solid').length
        const partly = material.pagesRead != null && material.pagesRead < material.pageCount
        const reading = uploads.jobs.some((j) => j.id === material.id && isActive(j))
        return (
          <details key={material.id} open={material.id === current} className="rounded-lg border border-rule bg-sheet">
            <summary className="min-h-14 px-5 py-3">
              <span className="font-display text-lg font-bold break-words">{material.title}</span>
              <span className="block text-soft">{solid} of {topics.length} topics solid</span>
              {partly && <span className="block font-bold">{reading ? 'Still reading. ' : ''}{material.pagesRead} of {material.pageCount} pages read</span>}
            </summary>
            <div className="flex flex-wrap gap-3 px-5 pb-4">
              {topics.length > 0 && <LinkButton kind="secondary" to={`${base}/session/m:${material.id}`}>Study this</LinkButton>}
              <Button kind="quiet" onClick={() => setReading(material)}>Open it</Button>
              {partly && !reading && <Button kind="secondary" onClick={() => uploads.resume(course.id, material)}>Carry on reading</Button>}
              {!sample && <Button kind="quiet" onClick={() => setRemoving(material.id)}>Remove</Button>}
            </div>
            {removing === material.id && (
              <div className="mx-5 mb-4 space-y-3 rounded-md border-2 border-ink p-4">
                <p>This removes the material, its topics and your progress in them.</p>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={() => { setRemoving(null); change('removeMaterial', { courseId: course.id, materialId: material.id, topicIds: topics.map((t) => t.id) }) }}>Remove it</Button>
                  <Button kind="secondary" onClick={() => setRemoving(null)}>Keep it</Button>
                </div>
              </div>
            )}
            <ol className="divide-y divide-rule overflow-hidden rounded-b-lg border-t border-rule">
              {topics.map((t) => (
                <li key={t.id}>
                  <a href={`#/${base}/session/${t.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-5 py-3 -outline-offset-3 hover:bg-wash">
                    <span>{t.title}{pagesOf(t.segments ?? []).length > 0 && <span className="text-base text-soft"> (page {pagesOf(t.segments)[0]})</span>}</span><StatusBadge topic={t} />
                  </a>
                </li>
              ))}
            </ol>
          </details>
        )
      })}
      {!sample && <LinkButton kind="secondary" to={`${base}/material`}>Add more material</LinkButton>}
      {reading && <SourceViewer material={reading} onClose={() => setReading(null)} />}
    </section>
  )
}

export default function Course({ course }) {
  const { profile } = useStore()
  const base = `course/${course.id}`
  const summary = styleSummary(course.style)
  const last = course.sessions.at(-1)
  const sample = course.id === 'sample'

  return (
    <div className="space-y-8 pt-4">
      <div className="space-y-4">
        <h1 className="text-3xl sm:text-4xl">{course.name}</h1>
        {course.topics.length ? (
          <>
            {last && last.summary.solid && <p>Last time: {last.summary.solid.length} solid, {last.summary.shaky.length} to go again.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <LinkButton to={`${base}/session`}>{course.sessions.length ? 'Study now' : 'Start studying'}</LinkButton>
              <LinkButton kind="quiet" to={`${base}/exam`}>Exam practice</LinkButton>
              {course.style && <LinkButton kind="quiet" to={`${base}/past`}>Real past questions</LinkButton>}
            </div>
            {!profile.surveyDone && <p><a className="font-bold text-pen underline underline-offset-4" href={`#/survey/${sample ? 'sample' : 'courses'}`}>Answer three quick questions</a> to shape your sessions.</p>}
          </>
        ) : (
          course.materials.length ? <p className="text-lg">The first topics show up here soon after reading starts.</p> : <><p className="text-lg">Add your lecture material and we’ll find the topics in it.</p><LinkButton to={`${base}/material`}>Add material</LinkButton></>
        )}
      </div>

      {course.materials.length > 0 && <Materials course={course} />}
      {course.topics.length > 0 && (
        <>
          <Sheet className="space-y-3">
            <h2 className="text-2xl">Your lecturer’s style</h2>
            {summary ? <><p className="text-lg font-bold">{summary.headline}</p><p>{summary.parts}</p></>
              : <p>{sample ? 'This course comes with ten past questions. See what the lecturer tends to ask.' : 'Add past questions and your practice will be written the way your lecturer writes.'}</p>}
            <div className="flex flex-wrap gap-3">
              <LinkButton kind="secondary" to={`${base}/style`}>{summary ? 'See the style and compare' : sample ? 'Look at the past questions' : 'Add past questions'}</LinkButton>
              {summary && !sample && <LinkButton kind="secondary" to={`${base}/style/add`}>Add more past questions</LinkButton>}
            </div>
          </Sheet>

          <Sheet className="space-y-4">
            <h2 className="text-2xl">Study plan</h2>
            <Plan course={course} />
          </Sheet>
        </>
      )}

      <EditCourse course={course} />
    </div>
  )
}
