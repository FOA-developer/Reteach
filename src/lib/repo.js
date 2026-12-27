// Where work is kept. Both versions take the same operations, so the rest of the
// app does not care which one is in use. The sample course always stays in the browser.
import { DEFAULT_PROFILE } from './engine.js'

const LOCAL_KEY = 'reteach.v1'
const SAMPLE_KEY = 'reteach.sample.v2' // raise this when the sample course changes

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {
    throw new Error('This browser is out of storage space, so the last change was not saved.')
  }
}

export const sampleStore = {
  load: () => read(SAMPLE_KEY),
  save: (course) => write(SAMPLE_KEY, course),
  clear: () => localStorage.removeItem(SAMPLE_KEY),
}

export const localRepo = {
  async load() {
    const data = read(LOCAL_KEY)
    return { profile: { ...DEFAULT_PROFILE, ...data?.profile }, courses: data?.courses ?? [] }
  },
  async save(_op, state) { write(LOCAL_KEY, { profile: state.profile, courses: state.courses }) },
  async deleteEverything() { localStorage.removeItem(LOCAL_KEY) },
}

const ok = ({ data, error }) => {
  if (error) {
    console.error(error)
    // The database is missing a column this version needs.
    if (['PGRST204', '42703'].includes(error.code)) throw new Error('The database needs an update before this can be saved. The site owner should run the update files in the supabase folder.')
    throw new Error('Your last change could not be saved. Check your connection and try again.')
  }
  return data
}

// The database sends at most 1,000 rows at a time, so long lists come in pages.
async function all(query) {
  const rows = []
  for (;;) {
    const { data, error } = await query().range(rows.length, rows.length + 999)
    if (error) return { data: null, error }
    rows.push(...data)
    if (data.length < 1000) return { data: rows, error: null }
  }
}

const topicRow = (courseId, t, position) => ({ id: t.id, course_id: courseId, title: t.title, source_heading: t.sourceHeading, source_text: t.sourceText, position, status: t.status, material_id: t.materialId, segments: t.segments, parts: t.parts, progress: t.progress })

export function cloudRepo(db) {
  const operations = {
    profile: (p) => db.from('profiles').upsert({ struggles: p.struggles, focus_minutes: p.focusMinutes, text_size: p.textSize, spacing: p.spacing, survey_done: p.surveyDone, user_id: p.userId }),
    addCourse: (c) => db.from('courses').insert({ id: c.id, name: c.name, exam_date: c.examDate, minutes_per_day: c.minutesPerDay }),
    editCourse: (c) => db.from('courses').update({ name: c.name, exam_date: c.examDate, minutes_per_day: c.minutesPerDay }).eq('id', c.id),
    removeCourse: (c) => db.from('courses').delete().eq('id', c.id),
    async addMaterial({ courseId, material, topics, offset }) {
      ok(await db.from('materials').upsert({ id: material.id, course_id: courseId, title: material.title, text: material.text, kind: material.kind, page_count: material.pageCount, pages_read: material.pagesRead ?? null }))
      if (!topics.length) return { data: null, error: null }
      return db.from('topics').insert(topics.map((t, i) => topicRow(courseId, t, offset + i)))
    },
    // Moves "pages read" on only if nobody else has, so two tabs can't both add the same part.
    async growMaterial({ courseId, materialId, from, to, topics, offset }) {
      const move = (a, b) => db.from('materials').update({ pages_read: b }).eq('id', materialId).eq('pages_read', a).select('id')
      if (!ok(await move(from, to)).length) throw new Error('This file is already being read in another tab, or it was removed. Reload the page to see where it is.')
      if (!topics.length) return { data: null, error: null }
      const added = await db.from('topics').insert(topics.map((t, i) => topicRow(courseId, t, offset + i)))
      if (added.error) await move(to, from)
      return added
    },
    async removeMaterial({ materialId, topicIds }) {
      ok(await db.from('materials').delete().eq('id', materialId))
      // Its topics go with it. This also clears older ones that were never linked to it.
      for (let i = 0; i < topicIds.length; i += 100) ok(await db.from('topics').delete().in('id', topicIds.slice(i, i + 100)))
      return { data: null, error: null }
    },
    topicStatus: ({ topicId, status, progress }) => db.from('topics').update({ status, progress }).eq('id', topicId),
    async style({ courseId, text, style }) {
      ok(await db.from('past_questions').upsert({ course_id: courseId, text }))
      return db.from('style_profiles').upsert({ course_id: courseId, style })
    },
    async session({ courseId, session: s }) {
      ok(await db.from('sessions').insert({ id: s.id, course_id: courseId, started_at: s.startedAt, ended_at: s.endedAt, summary: s.summary }))
      if (s.attempts.length) ok(await db.from('attempts').insert(s.attempts.map((a) => ({ session_id: s.id, topic_id: a.topicId, question: a.question, answer: a.answer, correct: a.correct, hints_used: a.hints, seconds: a.seconds }))))
      if (s.adaptations.length) ok(await db.from('adaptations').insert(s.adaptations.map((a) => ({ session_id: s.id, topic_id: a.topicId, signal: a.signal, old_method: a.oldMethod, new_method: a.newMethod, reason: a.reason }))))
      return { data: null, error: null }
    },
  }
  return {
    async load() {
      const [profiles, courses, materials, topics, past, styles, sessions] = (await Promise.all([
        db.from('profiles').select('*'),
        db.from('courses').select('*').order('created_at'),
        db.from('materials').select('*').order('created_at'),
        all(() => db.from('topics').select('*').order('position').order('id')),
        db.from('past_questions').select('*'),
        db.from('style_profiles').select('*'),
        all(() => db.from('sessions').select('id, course_id, started_at, ended_at, summary').order('started_at').order('id')),
      ])).map(ok)
      const p = profiles[0]
      const mine = (rows, id) => rows.filter((r) => r.course_id === id)
      return {
        profile: p ? { struggles: p.struggles, focusMinutes: p.focus_minutes, textSize: p.text_size, spacing: p.spacing, surveyDone: p.survey_done } : { ...DEFAULT_PROFILE },
        courses: courses.map((c) => ({
          id: c.id, name: c.name, examDate: c.exam_date, minutesPerDay: c.minutes_per_day,
          materials: mine(materials, c.id).map((m) => ({ id: m.id, title: m.title, text: m.text, kind: m.kind ?? 'text', pageCount: m.page_count ?? null, pagesRead: m.pages_read ?? null })),
          topics: mine(topics, c.id).map((t) => ({ id: t.id, title: t.title, sourceHeading: t.source_heading, sourceText: t.source_text, status: t.status, materialId: t.material_id ?? null, segments: t.segments ?? [], parts: t.parts ?? [], progress: t.progress })),
          pastQuestions: mine(past, c.id)[0]?.text ?? '',
          style: mine(styles, c.id)[0]?.style ?? null,
          sessions: mine(sessions, c.id).map((s) => ({ id: s.id, startedAt: s.started_at, endedAt: s.ended_at, summary: s.summary })),
        })),
      }
    },
    async save(op) { ok(await operations[op.type](op.value)) },
    async deleteEverything() { ok(await db.rpc('delete_my_account')) },
  }
}
