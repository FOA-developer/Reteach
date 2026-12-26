import { useState } from 'react'
import { localDay } from '../lib/plan.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { Button, Field, inputClass, LinkButton, Sheet } from '../ui/ui.jsx'

export function CourseFields({ draft, set }) {
  return (
    <>
      <Field label="Course name"><input className={inputClass} required maxLength={120} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Exam date" hint="Leave empty if you don’t know yet"><input className={inputClass} type="date" min={localDay()} value={draft.examDate ?? ''} onChange={(e) => set({ examDate: e.target.value || null })} /></Field>
        <Field label="Minutes per day" hint="A small number is fine">
          <select className={inputClass} value={draft.minutesPerDay} onChange={(e) => set({ minutesPerDay: Number(e.target.value) })}>
            {[10, 15, 20, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </Field>
      </div>
    </>
  )
}

function CourseRow({ course }) {
  const solid = course.topics.filter((t) => t.status === 'solid').length
  return (
    <li>
      <a href={`#/course/${course.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 rounded-lg border border-rule bg-sheet px-5 py-4 hover:border-pen">
        <span className="font-display text-xl font-bold">{course.name}</span>
        <span className="text-soft">{course.topics.length ? `${solid} of ${course.topics.length} topics solid` : 'No notes yet'}</span>
      </a>
    </li>
  )
}

export default function Courses() {
  const { courses, sample, canAddCourses, accountsOn, change } = useStore()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', examDate: null, minutesPerDay: 20 })
  const set = (part) => setDraft((d) => ({ ...d, ...part }))

  function add(e) {
    e.preventDefault()
    if (!draft.name.trim()) return
    const course = { ...draft, name: draft.name.trim(), id: crypto.randomUUID(), materials: [], topics: [], pastQuestions: '', style: null, sessions: [] }
    change('addCourse', course)
    go(`course/${course.id}/material`)
  }

  return (
    <div className="space-y-6 pt-4">
      <h1 className="text-3xl">Your courses</h1>
      {courses.length > 0 && <ul className="grid gap-3">{courses.map((c) => <CourseRow key={c.id} course={c} />)}</ul>}
      {!canAddCourses ? (
        <Sheet className="space-y-4"><p className="text-lg">To use your own notes, make an account. It keeps your work safe across devices.</p><LinkButton to="signup">Make an account</LinkButton></Sheet>
      ) : adding ? (
        <Sheet>
          <form onSubmit={add} className="space-y-5">
            <h2 className="text-2xl">Add a course</h2>
            <CourseFields draft={draft} set={set} />
            <div className="flex flex-wrap gap-3"><Button type="submit">Next: add notes</Button><Button kind="quiet" onClick={() => setAdding(false)}>Cancel</Button></div>
          </form>
        </Sheet>
      ) : (
        <div className="space-y-4">
          {!courses.length && <p className="text-lg">Add the course you’re most worried about. One is enough to begin.</p>}
          <Button onClick={() => setAdding(true)}>Add a course</Button>
          {!accountsOn && <p className="text-soft">Your work is saved in this browser only.</p>}
        </div>
      )}
      <section className="space-y-3 border-t border-rule pt-6">
        <h2 className="text-xl">Sample course</h2>
        <ul><CourseRow course={sample} /></ul>
      </section>
    </div>
  )
}
