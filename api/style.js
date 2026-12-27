import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { squash } from './_lib/text.js'
import { locate, parsePast } from '../shared/source.js'
import { SAMPLE_PAST_QUESTIONS } from '../shared/sample.js'

const TYPES = ['define', 'explain', 'compare', 'apply', 'list', 'discuss', 'calculate', 'other']
const Style = z.object({
  questions: z.array(z.object({
    text: z.string().describe('The full question, copied exactly, including all its parts'),
    type: z.enum(TYPES).describe('The main thing it asks for'),
    verb: z.string().describe('The main command word, such as "distinguish"'),
    parts: z.number().int().describe('How many separate parts or tasks it has'),
    marks: z.number().int().nullable().describe('Total marks if shown, otherwise null'),
    figures: z.array(z.number().int()).describe('Numbers of the figures this question uses or refers to. Empty if none.'),
  })),
  structure: z.string().describe('One plain sentence on how the questions are usually built'),
  difficulty: z.string().describe('One plain sentence on what kind of thinking they need'),
})

export default route({
  input: z.object({ text: z.string().trim().min(15).max(60_000) }),
  material: (b) => [b.text],
  async run({ text }) {
    const { pages, figures } = parsePast(text)
    const bare = (s) => squash(s.replace(/\[Figure \d+\]/g, ' ')).split(' ').filter(Boolean)
    // Every word of the source, with the page it is on.
    const words = pages.flatMap((p, page) => bare(p.body).map((word) => ({ word, page })))
    const source = words.map((w) => w.word)
    return askForJson({
      task: 'style',
      maxTokens: 8000,
      schema: Style,
      system: `Label a lecturer's past exam questions so that practice can match their style.
- List every question once, up to 40. Keep lettered parts together with their question.
- Copy each question word for word. Do not invent, merge or improve questions.
- [Figure n] marks a drawing, table or code listed under <figures>. In "text", leave out the marker and any stray labels that belong to the drawing. In "figures", list the figures the question needs. A figure can sit at the end of the page its question is on.
- Do not state totals or counts. The app counts them.`,
      content: `<past_questions>\n${pages.map((p) => p.body).join('\n\n')}\n</past_questions>${figures.length ? `\n<figures>\n${figures.map((f, i) => `[Figure ${i}] on page ${f.page}. ${f.kind}: ${f.title}\n${f.content}`).join('\n\n')}\n</figures>` : ''}`,
      check(out) {
        // Keep only questions that really appear in what the student gave us.
        const questions = out.questions.flatMap((q) => {
          const place = locate(bare(q.text), source)
          return place ? [{ ...q, text: q.text.replace(/\[Figure \d+\]/g, '').trim(), from: words[place.start].page, to: words[place.end].page, figures: [...new Set(q.figures)].filter((i) => figures[i]) }] : []
        }).slice(0, 40)
        // A drawing nobody claimed still goes with a question on its page, so it is never lost.
        figures.forEach((f, i) => {
          if (questions.some((q) => q.figures.includes(i))) return
          questions.findLast((q) => q.from <= f.page && q.to >= f.page)?.figures.push(i)
        })
        if (!questions.length) throw new Error('questions must be copied word for word from the text')
        return {
          structure: out.structure.slice(0, 600),
          difficulty: out.difficulty.slice(0, 600),
          questions: questions.map(({ from, to, ...q }) => {
            const used = new Set([...pages.keys()].filter((p) => p >= from && p <= to).concat(q.figures.map((i) => figures[i].page)))
            return {
              ...q, text: q.text.replace(/^\s*\(?\d+[.)]\s*/, '').slice(0, 3000), verb: q.verb.slice(0, 40), parts: Math.max(1, q.parts),
              figures: q.figures.map((i) => ({ kind: figures[i].kind, title: figures[i].title, content: figures[i].content.slice(0, 2800) })),
              pictures: [...used].sort((a, b) => a - b).map((p) => pages[p].picture).filter(Boolean),
            }
          }),
        }
      },
    })
  },
  prepared: () => ({
    questions: SAMPLE_PAST_QUESTIONS,
    structure: 'Most questions give a small tree, array, graph or table and ask you to work through it.',
    difficulty: 'You need to carry out each step yourself, not only describe the method.',
  }),
})
