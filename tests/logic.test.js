import assert from 'node:assert/strict'
import test from 'node:test'
import { decide, describeRules, firstMethod, pickTopics, rulesFor, styleSummary, DEFAULT_PROFILE, STRUGGLES } from '../src/lib/engine.js'
import { cardCount, groupTopics, pickCards, recordCard } from '../src/lib/engine.js'
import { toBlocks, toSections } from '../shared/source.js'
import { buildPlan } from '../src/lib/plan.js'
import { PREPARED_LESSONS, PREPARED_QUESTIONS, SAMPLE_PAST_QUESTIONS, SAMPLE_TOPICS } from '../shared/sample.js'

const profile = (...struggles) => ({ ...DEFAULT_PROFILE, struggles })
const topics = (...statuses) => statuses.map((status, i) => ({ id: `t${i}`, title: `T${i}`, status }))

test('every survey answer changes the session', () => {
  const plain = JSON.stringify(rulesFor(profile()))
  for (const s of STRUGGLES) {
    assert.notEqual(JSON.stringify(rulesFor(profile(s.id))), plain, s.id)
    assert.ok(describeRules(rulesFor(profile(s.id))).length, s.id)
  }
  assert.equal(firstMethod(rulesFor(profile('taught'))), 'example')
  assert.ok(rulesFor(profile('dense')).maxWords <= 60)
})

test('the ladder goes simpler, example, analogy, steps, and never repeats', () => {
  const used = ['explain']
  for (const expected of ['simpler', 'example', 'analogy', 'steps']) {
    const r = decide({ signal: 'lost', used })
    assert.equal(r.method, expected)
    assert.ok(r.reason)
    used.push(r.method)
  }
  assert.equal(decide({ signal: 'lost', used }).action, 'shelve')
})

test('one wrong re-teaches, two wrong moves on as Shaky, correct is Solid', () => {
  assert.equal(decide({ signal: 'wrong', wrongCount: 1, used: ['explain'], seconds: 20 }).action, 'reteach')
  const second = decide({ signal: 'wrong', wrongCount: 2, used: ['explain', 'simpler'], seconds: 20 })
  assert.deepEqual([second.action, second.status], ['shelve', 'shaky'])
  assert.equal(decide({ signal: 'correct' }).status, 'solid')
})

test('a very fast wrong answer is a guess, and hints lead to smaller steps', () => {
  const guess = decide({ signal: 'wrong', wrongCount: 1, used: ['explain'], seconds: 1.5 })
  assert.equal(guess.signal, 'guess')
  assert.match(guess.reason, /slow this one down/)
  assert.equal(decide({ signal: 'hints', used: ['explain'] }).method, 'steps')
  assert.equal(decide({ signal: 'analogy', used: ['example'] }).status, null)
})

test('shaky topics are picked first', () => {
  assert.deepEqual(pickTopics(topics('solid', 'not_started', 'shaky'), 2).map((t) => t.id), ['t2', 't1'])
})

test('style counts are counted by code', () => {
  const s = styleSummary({ questions: SAMPLE_PAST_QUESTIONS })
  assert.equal(s.headline, '6 of 10 questions ask you to compare two things.')
  assert.equal(s.lowConfidence, false)
  assert.equal(styleSummary({ questions: SAMPLE_PAST_QUESTIONS.slice(0, 4) }).lowConfidence, true)
})

test('plan: starts today, repeats shaky topics, stops before the exam', () => {
  const plan = buildPlan({ topics: topics('not_started', 'shaky', 'solid'), examDate: '2027-01-10', minutesPerDay: 10, today: '2026-12-28' })
  assert.equal(plan.days[0].date, '2026-12-28')
  assert.equal(plan.days[0].items[0].topicId, 't1')
  assert.equal(plan.days.flatMap((d) => d.items).filter((i) => i.topicId === 't1').length, 3)
  assert.ok(plan.days.every((d) => d.date < '2027-01-10' && d.items.length <= 1))
  assert.equal(plan.tight, false)
})

test('plan: exam today, exam passed, too little time, no topics', () => {
  assert.equal(buildPlan({ topics: topics('shaky'), examDate: '2026-12-28', today: '2026-12-28' }).days.length, 1)
  assert.equal(buildPlan({ topics: topics('shaky'), examDate: '2026-12-27', today: '2026-12-28' }).examPassed, true)
  assert.equal(buildPlan({ topics: topics('shaky', 'shaky', 'shaky'), examDate: '2026-12-29', minutesPerDay: 10, today: '2026-12-28' }).tight, true)
  assert.deepEqual(buildPlan({ topics: [] }).days, [])
})

test('every prepared lesson is complete, and short enough', () => {
  for (const t of SAMPLE_TOPICS) {
    for (const method of ['explain', 'simpler', 'example', 'analogy', 'steps']) {
      const l = PREPARED_LESSONS[t.id][method]
      assert.equal(new Set(l.options).size, 4, `${t.id} ${method}`)
      assert.equal(l.hints.length, 2)
      assert.ok(l.card.split(/\s+/).length <= 60, `${t.id} ${method} is ${l.card.split(/\s+/).length} words`)
      assert.match(l.card, /\*\*.+?\*\*/)
    }
    assert.notEqual(PREPARED_QUESTIONS[t.id].styled.question, PREPARED_QUESTIONS[t.id].generic.question)
  }
})

test('blocks know their page and keep code and diagrams whole', () => {
  const text = '[[Page 1]]\nIntro line.\n\nSecond idea.\n[[Page 2]]\nBefore code\n```\ndef f(x):\n\n    return x\n```\nAfter\n\n[Diagram: tree]\nroot 8\nleft 3\n\nLast.'
  const blocks = toBlocks(text)
  assert.deepEqual(blocks.map((b) => b.page), [1, 1, 2, 2, 2, 2, 2])
  assert.ok(blocks.some((b) => b.text === '```\ndef f(x):\n\n    return x\n```'))
  assert.ok(blocks.some((b) => b.text === '[Diagram: tree]\nroot 8\nleft 3'))
  assert.ok(toBlocks('word '.repeat(3000)).every((b) => b.text.length <= 1000))
  assert.deepEqual(toSections(blocks, 30).flat(), blocks)
})

test('a topic is Solid only when every card is', () => {
  let t = { id: 'a', title: 'T', status: 'not_started', parts: [{ title: 'x' }, { title: 'y' }], progress: { done: [], missed: [] } }
  const step = (card, ok) => { t = { ...t, ...recordCard(t, card, ok) }; return t.status }
  assert.equal(cardCount(t), 2)
  assert.equal(step(0, true), 'not_started')
  assert.equal(step(1, false), 'shaky')
  assert.deepEqual(pickCards([t], 5).map((c) => c.card), [1])
  assert.equal(step(1, true), 'solid')
  assert.deepEqual(pickCards([t], 5).map((c) => c.card), [0, 1])
  assert.equal(recordCard({ title: 'old', status: 'not_started' }, 0, true).status, 'solid')
})

test('topics are grouped by material, and older ones are not lost', () => {
  const course = { materials: [{ id: 'm1' }, { id: 'm2' }], topics: [{ id: 'old', materialId: null }, { id: 'a', materialId: 'm2' }, { id: 'b', materialId: 'm1' }] }
  assert.deepEqual(groupTopics(course).map((g) => g.topics.map((t) => t.id)), [['old', 'b'], ['a']])
})
