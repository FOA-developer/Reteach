// The adaptive loop. This code, not the AI, decides what happens next,
// how a topic is scored and when to move on. The AI only writes content.

export const STRUGGLES = [
  { id: 'start', label: 'I can’t get started' },
  { id: 'focus', label: 'I lose focus halfway' },
  { id: 'forget', label: 'I read it and forget it' },
  { id: 'dense', label: 'Big blocks of text shut me down' },
  { id: 'blank', label: 'I know it but blank in the exam' },
  { id: 'taught', label: 'I don’t understand how it was taught' },
]

export const DEFAULT_PROFILE = { struggles: [], focusMinutes: 15, textSize: 'normal', spacing: 'normal', surveyDone: false }

export function rulesFor(profile) {
  const has = (id) => profile.struggles.includes(id)
  const maxWords = has('dense') ? 60 : has('focus') ? 70 : 110
  return {
    quickStart: has('start'),
    maxWords,
    breakAfterCards: has('focus') ? 3 : null,
    recall: has('forget'),
    exampleFirst: has('taught'),
    offerAnalogy: has('taught'),
    examCount: has('blank') ? 3 : 1,
    timer: has('blank'),
    cardsPerSession: Math.max(1, Math.min(8, Math.round(profile.focusMinutes / 5))),
  }
}

// Plain sentences that show the student what their answers changed.
export function describeRules(rules) {
  const lines = []
  if (rules.quickStart) lines.push('Starts with one tap and a step under two minutes')
  if (rules.breakAfterCards) lines.push('Shorter cards, with a break planned after every three')
  if (rules.recall) lines.push('Asks you to recall each idea before the question')
  if (rules.maxWords === 60) lines.push('No more than about 60 words on a card')
  if (rules.examCount > 1) lines.push('More exam practice at the end, with an optional timer')
  if (rules.exampleFirst) lines.push('Shows an example before the definition')
  return lines
}

export const METHOD_NAMES = {
  explain: 'Explanation', simpler: 'Simpler wording', example: 'Worked example', analogy: 'Analogy', steps: 'Smaller steps',
}
const LADDER = ['simpler', 'example', 'analogy', 'steps']
const METHOD_PHRASE = {
  simpler: 'here it is in simpler words', example: 'here’s an example instead',
  analogy: 'here’s a comparison instead', steps: 'here it is in smaller steps',
}
export const GUESS_SECONDS = 4

export const firstMethod = (rules) => (rules.exampleFirst ? 'example' : 'explain')
export const nextMethod = (used) => LADDER.find((m) => !used.includes(m)) ?? null

// signal: correct | wrong | lost | hints | analogy
// wrongCount includes the answer just given.
export function decide({ signal, wrongCount = 0, used, seconds = Infinity }) {
  if (signal === 'correct') return { action: 'advance', status: 'solid' }

  const guess = signal === 'wrong' && seconds < GUESS_SECONDS
  let method = nextMethod(used)
  if (signal === 'hints' && !used.includes('steps')) method = 'steps'
  if (signal === 'analogy' && !used.includes('analogy')) method = 'analogy'

  if ((signal === 'wrong' && wrongCount >= 2) || !method) {
    return {
      action: 'shelve', status: 'shaky', signal: guess ? 'guess' : signal, method: null,
      reason: 'This one needs another day, and that’s normal. It’s back in your plan, so let’s keep moving.',
    }
  }
  const phrase = METHOD_PHRASE[method]
  const reason = guess ? `Let’s slow this one down: ${phrase}.`
    : signal === 'lost' ? `Thanks for saying so. Let’s try another way: ${phrase}.`
    : signal === 'hints' ? `You used a couple of hints, so ${phrase}.`
    : signal === 'analogy' ? `You asked for a comparison, so ${phrase}.`
    : `That one didn’t land, so ${phrase}.`
  // Asking for a comparison is a preference, so it leaves the status alone.
  return { action: 'reteach', status: signal === 'analogy' ? null : 'shaky', signal: guess ? 'guess' : signal, method, reason }
}

export const STATUS = {
  not_started: { label: 'Not started', mark: '○' },
  shaky: { label: 'Shaky', mark: '◐' },
  solid: { label: 'Solid', mark: '●' },
}

// Shaky topics come first, then new ones, then Solid ones for review.
export function pickTopics(topics, count) {
  const rank = { shaky: 0, not_started: 1, solid: 2 }
  return topics.map((t, i) => ({ t, i })).sort((a, b) => rank[a.t.status] - rank[b.t.status] || a.i - b.i).slice(0, count).map((x) => x.t)
}

// A topic is taught as several cards. Topics without a card list, such as the
// sample's, are a single card.
export const cardCount = (topic) => topic.parts?.length || 1
export const cardTitle = (topic, i) => topic.parts?.[i]?.title ?? topic.title
const progressOf = (topic) => topic.progress ?? (topic.status === 'solid' ? { done: [0], missed: [] } : { done: [], missed: [] })
export const doneCount = (topic) => progressOf(topic).done.length

// Records one card and works out the topic's status. Solid means every card is.
export function recordCard(topic, card, ok) {
  const p = progressOf(topic)
  const without = (list) => list.filter((i) => i !== card)
  const progress = ok ? { done: [...without(p.done), card], missed: without(p.missed) } : { done: without(p.done), missed: [...without(p.missed), card] }
  const status = progress.missed.length ? 'shaky' : progress.done.length >= cardCount(topic) ? 'solid' : 'not_started'
  return { progress, status }
}

// Cards to study now: missed ones first, then the next unseen ones in order.
// When everything asked for is Solid, it becomes a review.
export function pickCards(topics, count) {
  const queue = []
  for (const topic of pickTopics(topics, topics.length)) {
    const { done, missed } = progressOf(topic)
    const all = Array.from({ length: cardCount(topic) }, (_, i) => i)
    const open = [...all.filter((i) => missed.includes(i)), ...all.filter((i) => !missed.includes(i) && !done.includes(i))]
    // Finish a topic that is already under way before opening a new one.
    const rank = topic.status === 'solid' ? 3 : missed.length || topic.status === 'shaky' ? 0 : done.length ? 1 : 2
    queue.push({ rank, cards: (open.length ? open : all).map((card) => ({ topic, card })) })
  }
  return queue.sort((a, b) => a.rank - b.rank).flatMap((q) => q.cards).slice(0, count)
}

// Topics in the order they were added, under the material they came from.
export function groupTopics(course) {
  const groups = course.materials.map((material) => ({ material, topics: course.topics.filter((t) => t.materialId === material.id) }))
  // Topics made before materials were linked belong to the first one.
  const loose = course.topics.filter((t) => !course.materials.some((m) => m.id === t.materialId))
  if (loose.length && groups.length) groups[0].topics = [...loose, ...groups[0].topics]
  return groups
}
export const materialFor = (course, topic) => groupTopics(course).find((g) => g.topics.some((t) => t.id === topic.id))?.material ?? null
export const segmentsOf = (topic) => (topic.segments?.length ? topic.segments : [{ page: null, text: topic.sourceText }])

// Counts come from the labelled questions, never from the AI's own totals.
const TYPE_PHRASE = {
  compare: 'ask you to compare two things', define: 'ask for a definition', explain: 'ask you to explain something',
  apply: 'give you a situation to apply ideas to', list: 'ask you to list things', discuss: 'ask you to discuss or argue',
  calculate: 'ask you to calculate something', other: 'use another format',
}
export function styleSummary(style) {
  const qs = style?.questions ?? []
  if (!qs.length) return null
  const counts = {}
  for (const q of qs) counts[q.type] = (counts[q.type] ?? 0) + 1
  const [topType, topCount] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  const multi = qs.filter((q) => q.parts >= 2).length
  const marks = qs.map((q) => q.marks).filter(Boolean).sort((a, b) => a - b)
  const verbs = {}
  for (const q of qs) if (q.verb) verbs[q.verb.toLowerCase()] = (verbs[q.verb.toLowerCase()] ?? 0) + 1
  return {
    total: qs.length,
    headline: `${topCount} of ${qs.length} questions ${TYPE_PHRASE[topType]}.`,
    parts: multi ? `${multi} of ${qs.length} have two or more parts.` : 'None have more than one part.',
    marks: marks.length ? (marks[0] === marks.at(-1) ? `Each is worth ${marks[0]} marks.` : `Marks run from ${marks[0]} to ${marks.at(-1)}.`) : null,
    verbs: Object.entries(verbs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([verb, count]) => ({ verb, count })),
    lowConfidence: qs.length < 5,
  }
}
