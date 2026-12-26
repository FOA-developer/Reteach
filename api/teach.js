import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { wordCount } from './_lib/text.js'
import { PREPARED_LESSONS, SAMPLE_TOPICS } from '../shared/sample.js'

const METHODS = ['explain', 'simpler', 'example', 'analogy', 'steps']
const METHOD_RULES = {
  explain: 'Explain the idea directly and clearly.',
  simpler: 'Use much simpler, everyday wording. No jargon except the key term.',
  example: 'Start with one concrete worked example, then state the idea it shows.',
  analogy: 'Compare the idea to something from everyday student life, and say what matches what.',
  steps: 'Break the idea into 3 or 4 tiny numbered steps, each on its own line starting "**Step 1:**".',
}

const Lesson = z.object({
  card: z.string(),
  keyTerm: z.string(),
  checkQuestion: z.string(),
  correctOption: z.string(),
  wrongOptions: z.array(z.string()).describe('Exactly 3'),
  hints: z.array(z.string()).describe('Exactly 2: a gentle nudge, then a stronger one. Neither gives the answer.'),
  expectedPoints: z.array(z.string()).describe('2 to 4 short points a student should recall from the card'),
})

const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function finish(lesson, correct, wrong, method, topic) {
  const options = shuffle([correct, ...wrong])
  return {
    card: lesson.card, keyTerm: lesson.keyTerm, checkQuestion: lesson.checkQuestion, hints: lesson.hints,
    expectedPoints: lesson.expectedPoints, options, correctIndex: options.indexOf(correct), method, sourceHeading: topic.sourceHeading,
  }
}

export default route({
  input: z.object({
    topic: z.object({ title: z.string().max(200), sourceHeading: z.string().max(200), sourceText: z.string().min(20).max(5000) }),
    method: z.enum(METHODS),
    previousMethods: z.array(z.enum(METHODS)).max(10),
    previousQuestions: z.array(z.string().max(600)).max(10),
    rules: z.object({ maxWords: z.number().int().min(40).max(160) }),
  }),
  material: (b) => [b.topic.sourceText],
  async run({ topic, method, previousMethods, previousQuestions, rules }) {
    let tries = 0
    const lesson = await askForJson({
      task: 'teach',
      maxTokens: 3000,
      schema: Lesson,
      system: `Teach one idea on a study card, then write one multiple-choice check question.
- ${METHOD_RULES[method]}
- The card has at most ${rules.maxWords} words and one idea. Put the key term in **bold** once.
- The check question tests understanding of the card. The card must contain what is needed to answer it.
- Exactly one option is correct. The three wrong ones are believable, clearly wrong, and similar in length.
- If the student has seen earlier cards, teach it in a clearly different way and ask a different question.`,
      content: `<material heading="${topic.sourceHeading.replace(/[<>"]/g, '')}">\n${topic.sourceText}\n</material>
Topic: ${topic.title}
Teaching methods already tried: ${previousMethods.join(', ') || 'none'}
Questions already asked: ${previousQuestions.join(' | ') || 'none'}`,
      check(out) {
        const wrong = [...new Set(out.wrongOptions.map((o) => o.trim()))].filter((o) => o && o !== out.correctOption.trim())
        if (wrong.length < 3) throw new Error('there must be exactly 3 different wrong options')
        if (out.hints.length < 2) throw new Error('there must be 2 hints')
        if (!out.card.trim() || !out.expectedPoints.length) throw new Error('the card or the expected points were empty')
        // One retry for length, then accept a slightly long card rather than fail.
        if (tries++ === 0 && wordCount(out.card) > rules.maxWords * 1.15) throw new Error(`the card must be at most ${rules.maxWords} words`)
        return { ...out, wrongOptions: wrong.slice(0, 3), hints: out.hints.slice(0, 2) }
      },
    })
    return finish(lesson, lesson.correctOption.trim(), lesson.wrongOptions, method, topic)
  },
  prepared({ topic, method }) {
    const sample = SAMPLE_TOPICS.find((t) => t.sourceText === topic.sourceText)
    const lesson = sample && PREPARED_LESSONS[sample.id][method]
    return lesson ? finish(lesson, lesson.options[0], lesson.options.slice(1), method, topic) : null
  },
})
