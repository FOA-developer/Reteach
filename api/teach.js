import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { attr, hasFigure, wordCount } from './_lib/text.js'
import { PREPARED_LESSONS, SAMPLE_TOPICS } from '../shared/sample.js'

const METHODS = ['explain', 'simpler', 'example', 'analogy', 'steps']
const METHOD_RULES = {
  explain: 'Explain the idea directly and clearly.',
  simpler: 'Use much simpler, everyday wording around the exact terms.',
  example: 'Start with one concrete worked example, then state the idea it shows. For code or an algorithm, trace it with real values.',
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
  usedBlocks: z.array(z.number().int()).describe('Numbers of the blocks the card is taken from, the main one first'),
})

const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function finish(lesson, correct, wrong, method, topic, used) {
  const options = shuffle([correct, ...wrong])
  return {
    card: lesson.card, keyTerm: lesson.keyTerm, checkQuestion: lesson.checkQuestion, hints: lesson.hints,
    expectedPoints: lesson.expectedPoints, options, correctIndex: options.indexOf(correct), method, sourceHeading: topic.sourceHeading, usedSegments: used,
  }
}

export default route({
  input: z.object({
    topic: z.object({
      title: z.string().max(200),
      sourceHeading: z.string().max(200),
      segments: z.array(z.object({ page: z.number().int().nullable(), text: z.string().min(1).max(8000) })).min(1).max(60),
    }).refine((t) => t.segments.reduce((n, s) => n + s.text.length, 0) <= 9000, 'too long'),
    focus: z.object({ title: z.string().max(200), segments: z.array(z.number().int().min(0)).max(10) }).nullable(),
    method: z.enum(METHODS),
    previousMethods: z.array(z.enum(METHODS)).max(10),
    previousQuestions: z.array(z.string().max(1500)).max(12),
    rules: z.object({ maxWords: z.number().int().min(40).max(160) }),
  }),
  material: (b) => b.topic.segments.map((s) => s.text),
  async run({ topic, focus, method, previousMethods, previousQuestions, rules }) {
    const { segments } = topic
    const focusBlocks = (focus?.segments ?? []).filter((i) => segments[i])
    let tries = 0
    const lesson = await askForJson({
      task: 'teach',
      maxTokens: 4000,
      schema: Lesson,
      system: `Teach one idea on a study card, then write one multiple-choice check question.
- ${METHOD_RULES[method]}
- Teach ONLY the idea named in the request. Other cards cover the rest.
- Simplify the wording, never the content. Keep the exact terms, names, values, conditions and complexities, because exams test them.
- The card has at most ${rules.maxWords} words, not counting code. Put the key term in **bold** once.
- If the idea involves code, show the lines that matter, copied exactly from the material with their indentation, between lines of three backticks. Never invent code. Use single backticks for code inside a sentence.
- If the idea is in a diagram or table, the student sees the original page beside the card. Tell them what to look at and what it means.
- The check question tests understanding of this card, at exam level. For code, ask what it does, returns or does next. For a diagram, ask about its structure or its next state. The card must hold what is needed to answer.
- Exactly one option is correct. The three wrong ones are believable, clearly wrong, and similar in length.
- If the student has seen earlier cards, teach it in a clearly different way and ask a different question.`,
      content: `<material heading="${attr(topic.sourceHeading)}">\n${segments.map((s, i) => `[${i}] ${s.text}`).join('\n')}\n</material>
Topic: ${topic.title}
Idea for this card: ${focus ? `${focus.title}${focusBlocks.length ? ` (blocks ${focusBlocks.join(', ')})` : ''}` : topic.title}
Teaching methods already tried: ${previousMethods.join(', ') || 'none'}
Questions already asked: ${previousQuestions.join(' | ') || 'none'}`,
      check(out) {
        const wrong = [...new Set(out.wrongOptions.map((o) => o.trim()))].filter((o) => o && o !== out.correctOption.trim())
        if (wrong.length < 3) throw new Error('there must be exactly 3 different wrong options')
        if (out.hints.length < 2) throw new Error('there must be 2 hints')
        if (!out.card.trim() || !out.expectedPoints.length) throw new Error('the card or the expected points were empty')
        // One retry for length, then accept a slightly long card rather than fail.
        if (tries++ === 0 && wordCount(out.card) > rules.maxWords * 1.15) throw new Error(`the card must be at most ${rules.maxWords} words, not counting code`)
        return { ...out, wrongOptions: wrong.slice(0, 3), hints: out.hints.slice(0, 2) }
      },
    })
    // The source shown to the student must be a real block. A diagram the card relies on comes too.
    const used = [...new Set(lesson.usedBlocks)].filter((i) => segments[i]).slice(0, 4)
    if (!used.length) used.push(...(focusBlocks.length ? focusBlocks : [0]))
    for (const i of focusBlocks) if (hasFigure(segments[i].text) && !used.includes(i)) used.push(i)
    return finish(lesson, lesson.correctOption.trim(), lesson.wrongOptions, method, topic, used)
  },
  prepared({ topic, focus, method }) {
    const sample = SAMPLE_TOPICS.find((t) => t.segments[0].text === topic.segments[0].text)
    if (!sample) return null
    const card = Math.max(0, sample.parts.findIndex((p) => p.title === focus?.title))
    const lesson = PREPARED_LESSONS[sample.id][card][method]
    return finish(lesson, lesson.options[0], lesson.options.slice(1), method, topic, sample.parts[card].segments)
  },
})
