import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { bareQuestion, squash } from './_lib/text.js'
import { PREPARED_QUESTIONS, SAMPLE_TOPICS } from '../shared/sample.js'

const Questions = z.object({
  questions: z.array(z.object({
    question: z.string(),
    type: z.string(),
    marks: z.number().int(),
    markingPoints: z.array(z.string()).describe('2 to 8 short points that earn marks. ONE fact each, all from the material'),
    topicIndexes: z.array(z.number().int()).describe('Every topic needed for a full answer, the main one first'),
    styleReason: z.string().describe('One short sentence to the student on which habit of the lecturer it copies. Empty when no past questions are given.'),
  })),
})

// Picks which past questions to imitate: the lecturer's most common kind first.
// Within a kind it prefers one about a different topic, so the shape is copied and not the question.
export function chooseShapes(past, topics, count) {
  const frequency = {}
  for (const q of past) frequency[q.type] = (frequency[q.type] ?? 0) + 1
  const words = new Set(squash(topics.map((t) => `${t.title} ${t.sourceText}`).join(' ')).split(' ').filter((w) => w.length > 4))
  const overlap = (q) => {
    const own = squash(q.text).split(' ')
    return own.filter((w) => words.has(w)).length / own.length
  }
  return past.map((q, i) => ({ i, f: frequency[q.type], o: overlap(q) })).sort((a, b) => b.f - a.f || a.o - b.o || a.i - b.i).slice(0, count).map((x) => x.i)
}

export default route({
  input: z.object({
    topics: z.array(z.object({ id: z.string().max(60), title: z.string().max(200), sourceText: z.string().min(20).max(8000) })).min(1).max(5),
    style: z.object({
      questions: z.array(z.object({ text: z.string().max(3000), type: z.string().max(40), verb: z.string().max(40), parts: z.number(), marks: z.number().nullable() })).min(1).max(40),
      structure: z.string().max(600),
      difficulty: z.string().max(600),
    }).nullable(),
    count: z.number().int().min(1).max(4),
  }),
  material: (b) => [...b.topics.map((t) => t.sourceText), ...(b.style?.questions.map((q) => q.text) ?? [])],
  async run({ topics, style, count }) {
    const past = style?.questions ?? []
    const shapes = chooseShapes(past, topics, count)
    const result = await askForJson({
      task: 'questions',
      maxTokens: 4000,
      schema: Questions,
      system: `Write ${count} exam practice question${count > 1 ? 's' : ''} that can be answered fully from the material.
${style ? `Each question follows the shape of the one past question assigned to it: the SAME command word, the same number and kind of parts, the same marks, and the same extras such as asking for an example. Only the subject matter changes, to fit the material. Never repeat a past question, even with small wording changes. Ask about something the past questions have not asked.
Example of a styleReason: Your lecturer often asks "distinguish between", then wants an example.`
    : 'No past questions are available. Write plain, general questions, each one short sentence with one part. Set styleReason to "".'}
- Test exact details from the material: code, traces, diagrams, tables, conditions and complexity as well as definitions.
- When a question relies on code or a diagram, include the code or describe the diagram in the question, copied exactly. Put code between lines of three backticks.
- Answers are typed. Where an exam would ask for a drawing, ask the student to describe it or give each step in words.
- Spread the questions across the topics.
- topicIndexes lists every topic a full answer needs.
- Every marking point states one fact from the material. Split a point that joins two facts. Do not write "the material says".`,
      content: `${topics.map((t, i) => `<material topic="${i}">\n${t.title}\n${t.sourceText}\n</material>`).join('\n')}
${style ? `<past_questions>\n${past.map((q, i) => `[${i}] ${q.text}`).join('\n')}\n</past_questions>\n${shapes.map((s, i) => `Question ${i + 1} follows the shape of past question [${s}].`).join('\n')}` : ''}`,
      check(out) {
        const known = new Set(past.map((q) => bareQuestion(q.text)))
        const good = out.questions
          .map((q, position) => ({ ...q, position, topicIndexes: [...new Set(q.topicIndexes)].filter((i) => topics[i]) }))
          .filter((q) => q.question.trim() && q.markingPoints.length && q.topicIndexes.length && !known.has(bareQuestion(q.question)))
        if (!good.length) throw new Error('each question needs marking points and valid topicIndexes, and must not repeat a past question')
        return { questions: good.slice(0, count) }
      },
    })
    return {
      questions: result.questions.map(({ topicIndexes, position, ...q }) => ({
        ...q,
        markingPoints: q.markingPoints.slice(0, 8),
        marks: Math.max(1, Math.min(100, q.marks)),
        topicId: topics[topicIndexes[0]].id,
        topicIds: topicIndexes.map((i) => topics[i].id),
        styleReason: style ? q.styleReason : '',
        matchedQuestion: past[shapes[position]]?.text ?? null,
      })),
    }
  },
  prepared({ topics, style, count }) {
    const known = topics.map((t) => ({ t, sample: SAMPLE_TOPICS.find((s) => s.sourceText === t.sourceText) })).filter((x) => x.sample)
    if (!known.length) return null
    const questions = known.slice(0, count).map(({ t, sample }) => {
      const { hints, modelAnswer, ...q } = PREPARED_QUESTIONS[sample.id][style ? 'styled' : 'generic']
      return { ...q, topicId: t.id, topicIds: [t.id], matchedQuestion: style?.questions[q.matchedQuestion]?.text ?? null }
    })
    return { questions }
  },
})
