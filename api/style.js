import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { squash } from './_lib/text.js'
import { SAMPLE_PAST_QUESTIONS } from '../shared/sample.js'

const TYPES = ['define', 'explain', 'compare', 'apply', 'list', 'discuss', 'calculate', 'other']
const Style = z.object({
  questions: z.array(z.object({
    text: z.string().describe('The full question, copied exactly, including all its parts'),
    type: z.enum(TYPES).describe('The main thing it asks for'),
    verb: z.string().describe('The main command word, such as "distinguish"'),
    parts: z.number().int().describe('How many separate parts or tasks it has'),
    marks: z.number().int().nullable().describe('Total marks if shown, otherwise null'),
  })),
  structure: z.string().describe('One plain sentence on how the questions are usually built'),
  difficulty: z.string().describe('One plain sentence on what kind of thinking they need'),
})

export default route({
  input: z.object({ text: z.string().trim().min(15).max(30_000) }),
  material: (b) => [b.text],
  async run({ text }) {
    const source = squash(text)
    return askForJson({
      task: 'style',
      maxTokens: 8000,
      schema: Style,
      system: `Label a lecturer's past exam questions so that practice can match their style.
- List every question once, up to 40. Keep lettered parts together with their question.
- Copy each question word for word. Do not invent, merge or improve questions.
- Do not state totals or counts. The app counts them.`,
      content: `<past_questions>\n${text}\n</past_questions>`,
      check(out) {
        // Keep only questions that really appear in what the student gave us.
        const questions = out.questions.filter((q) => q.text.trim() && source.includes(squash(q.text)))
        if (!questions.length) throw new Error('questions must be copied word for word from the text')
        return {
          structure: out.structure.slice(0, 600),
          difficulty: out.difficulty.slice(0, 600),
          questions: questions.slice(0, 40).map((q) => ({ ...q, text: q.text.replace(/^\s*\(?\d+[.)]\s*/, '').slice(0, 3000), verb: q.verb.slice(0, 40), parts: Math.max(1, q.parts) })),
        }
      },
    })
  },
  prepared: () => ({
    questions: SAMPLE_PAST_QUESTIONS,
    structure: 'Most questions ask for a difference between two ideas, then want an example or a judgement.',
    difficulty: 'You need to use the ideas, not only repeat a definition.',
  }),
})
