import { cardCount, doneCount } from './engine.js'

// The plan is worked out fresh from today every time it is shown. A missed day
// simply moves forward, so nothing is ever marked late or broken.

const DAY = 86_400_000
const MINUTES_PER_CARD = 3
// What is left of a topic, or a short look back once it is Solid.
const minutesFor = (t) => Math.min(45, Math.max(6, MINUTES_PER_CARD * (cardCount(t) - doneCount(t))))
const HORIZON_DAYS = 14

// Dates are handled as local calendar days, written YYYY-MM-DD.
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const toUTC = (day) => Date.parse(`${day}T00:00:00Z`)
const addDays = (day, n) => new Date(toUTC(day) + n * DAY).toISOString().slice(0, 10)
export const daysBetween = (from, to) => Math.round((toUTC(to) - toUTC(from)) / DAY)

export function buildPlan({ topics, examDate, minutesPerDay = 20, today = localDay() }) {
  if (!topics.length) return { days: [], tight: false, examPassed: false }
  const untilExam = examDate ? daysBetween(today, examDate) : null
  if (untilExam !== null && untilExam < 0) return { days: [], tight: false, examPassed: true }

  // Study up to the day before the exam. If the exam is today, use today.
  const dayCount = untilExam === null ? HORIZON_DAYS : Math.max(1, Math.min(untilExam, 60))
  const days = Array.from({ length: dayCount }, (_, i) => ({ date: addDays(today, i), items: [] }))

  let tight = false
  const place = (topic, from, kind) => {
    const minutes = kind === 'Learn' || kind === 'Go again' ? minutesFor(topic) : 6
    for (let i = from; i < dayCount; i++) {
      const day = days[i]
      const used = day.items.reduce((n, x) => n + x.minutes, 0)
      if ((!used || used + minutes <= minutesPerDay) && !day.items.some((x) => x.topicId === topic.id)) {
        day.items.push({ topicId: topic.id, title: topic.title, kind, minutes })
        return i
      }
    }
    return -1
  }

  // First pass: every topic that is not Solid gets a session, Shaky ones first.
  const shaky = topics.filter((t) => t.status === 'shaky')
  const fresh = topics.filter((t) => t.status === 'not_started')
  const firstDay = new Map()
  for (const t of [...shaky, ...fresh]) {
    const at = place(t, 0, t.status === 'shaky' ? 'Go again' : 'Learn')
    if (at < 0) tight = true
    else firstDay.set(t.id, at)
  }
  // Then repeats with growing gaps. Shaky topics get two, the rest get one.
  for (const t of shaky) {
    if (!firstDay.has(t.id)) continue
    const second = place(t, firstDay.get(t.id) + 2, 'Repeat')
    if (second >= 0) place(t, second + 3, 'Repeat')
  }
  for (const t of fresh) if (firstDay.has(t.id)) place(t, firstDay.get(t.id) + 3, 'Quick check')
  for (const t of topics.filter((x) => x.status === 'solid')) place(t, Math.min(4, dayCount - 1), 'Quick check')

  return { days: days.filter((d) => d.items.length), tight, examPassed: false }
}
