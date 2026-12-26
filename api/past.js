import { z } from 'zod'
import { AppError, askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { squash } from './_lib/text.js'

const Marking = z.object({
  covered: z.boolean().describe('True only if the material holds enough to answer the main part of the question'),
  topicIndexes: z.array(z.number().int()).describe('Every topic needed for a full answer, the main one first'),
  markingPoints: z.array(z.string()).describe('2 to 8 short points that earn marks. ONE fact each, all from the material. Empty if not covered.'),
  marks: z.number().int().nullable().describe('Total marks if the question shows them, otherwise null'),
})

// Picks the topics that share the most words with the question, to keep each call small.
export function closestTopics(question, topics, count = 6) {
  const words = new Set(squash(question).split(' ').filter((w) => w.length > 3))
  const score = (t) => {
    const text = new Set(squash(`${t.title} ${t.sourceText}`).split(' '))
    return [...words].filter((w) => text.has(w)).length
  }
  return topics.map((t, i) => ({ t, i, s: score(t) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, count).map((x) => x.t)
}

// Prepares one real past question for practice, using only the student's own notes.
export default route({
  input: z.object({
    question: z.string().trim().min(5).max(3000),
    topics: z.array(z.object({ id: z.string().max(60), title: z.string().max(200), sourceText: z.string().min(20).max(8000) })).min(1).max(80),
  }),
  material: (b) => [b.question, ...b.topics.map((t) => t.sourceText)],
  async run({ question, topics }) {
    const near = closestTopics(question, topics)
    const out = await askForJson({
      task: 'past',
      maxTokens: 3000,
      schema: Marking,
      system: `Prepare marking points for one real past exam question, using only the material.
If the material does not cover the main part of the question, set covered to false and give no points. Do not use outside knowledge.`,
      content: `${near.map((t, i) => `<material topic="${i}">\n${t.title}\n${t.sourceText}\n</material>`).join('\n')}\n<question>\n${question}\n</question>`,
      check(r) {
        const topicIndexes = [...new Set(r.topicIndexes)].filter((i) => near[i]).slice(0, 5)
        if (r.covered && (!r.markingPoints.length || !topicIndexes.length)) throw new Error('marking points and valid topicIndexes are needed')
        return { ...r, topicIndexes }
      },
    })
    if (!out.covered) throw new AppError(422, 'Your notes don’t cover this question yet. Add the notes for it, or pick another one.')
    return { question, type: 'past', topicId: near[out.topicIndexes[0]].id, topicIds: out.topicIndexes.map((i) => near[i].id), markingPoints: out.markingPoints.slice(0, 8), marks: out.marks, styleReason: '', matchedQuestion: null }
  },
})
