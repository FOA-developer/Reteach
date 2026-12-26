import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { bareQuestion } from './_lib/text.js'
import { PREPARED_QUESTIONS, SAMPLE_TOPICS } from '../shared/sample.js'

const Questions = z.object({
  questions: z.array(z.object({
    question: z.string(),
    type: z.string(),
    marks: z.number().int(),
    markingPoints: z.array(z.string()).describe('2 to 8 short points that earn marks. ONE fact each, all from the material'),
    topicIndexes: z.array(z.number().int()).describe('Every topic needed for a full answer, the main one first'),
    styleReason: z.string().describe('One short sentence on which habit of the lecturer it copies. Empty when no past questions are given.'),
    matchedQuestion: z.number().int().nullable().describe('Number of the past question it is modelled on, or null'),
  })),
})

export default route({
  input: z.object({
    topics: z.array(z.object({ id: z.string().max(60), title: z.string().max(200), sourceText: z.string().min(20).max(5000) })).min(1).max(5),
    style: z.object({
      questions: z.array(z.object({ text: z.string().max(3000), type: z.string().max(40), verb: z.string().max(40), parts: z.number(), marks: z.number().nullable() })).min(1).max(40),
      structure: z.string().max(600),
      difficulty: z.string().max(600),
    }).nullable(),
    count: z.number().int().min(1).max(4),
  }),
  material: (b) => [...b.topics.map((t) => t.sourceText), ...(b.style?.questions.map((q) => q.text) ?? [])],
  async run({ topics, style, count }) {
    const past = style?.questions.slice(0, 15) ?? []
    const result = await askForJson({
      task: 'questions',
      maxTokens: 4000,
      schema: Questions,
      system: `Write ${count} exam practice question${count > 1 ? 's' : ''} that can be answered fully from the material.
${style ? `Copy the lecturer's style: command words, number of parts, how marks are given and the kind of thinking. Never repeat a past question, even with small wording changes. Ask about something the past questions have not asked.
Set matchedQuestion to the past question whose shape you followed, and say why in styleReason, for example: Your lecturer often asks "distinguish between".`
    : 'No past questions are available. Write plain, general questions. Set styleReason to "" and matchedQuestion to null.'}
- Spread the questions across the topics.
- topicIndexes lists every topic a full answer needs.
- Every marking point states one fact from the material. Split a point that joins two facts. Do not write "the material says".`,
      content: `${topics.map((t, i) => `<material topic="${i}">\n${t.title}\n${t.sourceText}\n</material>`).join('\n')}
${style ? `<past_questions>\n${past.map((q, i) => `[${i}] ${q.text}`).join('\n')}\nStructure: ${style.structure}\nThinking: ${style.difficulty}\n</past_questions>` : ''}`,
      check(out) {
        const known = new Set(past.map((q) => bareQuestion(q.text)))
        const good = out.questions
          .map((q) => ({ ...q, topicIndexes: [...new Set(q.topicIndexes)].filter((i) => topics[i]) }))
          .filter((q) => q.question.trim() && q.markingPoints.length && q.topicIndexes.length && !known.has(bareQuestion(q.question)))
        if (!good.length) throw new Error('each question needs marking points and valid topicIndexes, and must not repeat a past question')
        return { questions: good.slice(0, count) }
      },
    })
    return {
      questions: result.questions.map(({ topicIndexes, ...q }) => ({
        ...q,
        markingPoints: q.markingPoints.slice(0, 8),
        marks: Math.max(1, Math.min(100, q.marks)),
        topicId: topics[topicIndexes[0]].id,
        topicIds: topicIndexes.map((i) => topics[i].id),
        styleReason: style ? q.styleReason : '',
        matchedQuestion: past[q.matchedQuestion]?.text ?? null,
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
