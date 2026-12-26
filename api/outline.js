import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { toBlocks } from './_lib/text.js'

const Outline = z.object({
  topics: z.array(z.object({
    title: z.string(),
    sourceHeading: z.string().describe('The nearest heading or page marker in the material, copied exactly'),
    firstBlock: z.number().int(),
    lastBlock: z.number().int(),
    prerequisites: z.array(z.number().int()).describe('Positions, from 0, of earlier topics needed first'),
  })),
})

export default route({
  input: z.object({ text: z.string().trim().min(80).max(60_000) }),
  material: (b) => [b.text],
  async run({ text }) {
    const blocks = toBlocks(text)
    const result = await askForJson({
      task: 'outline',
      maxTokens: 6000,
      schema: Outline,
      system: `Split the material into study topics, in a sensible learning order.
- Each topic is ONE idea a student can learn in about five minutes.
- Give between 1 and 12 topics. Skip title pages, contents, references and admin notes.
- firstBlock and lastBlock are the block numbers that teach the topic. Keep the range tight, at most 8 blocks.
- Titles are short and specific.`,
      content: `<material>\n${blocks.map((b, i) => `[${i}] ${b}`).join('\n')}\n</material>`,
      check(out) {
        const topics = out.topics
          .filter((t) => t.firstBlock >= 0 && t.lastBlock >= t.firstBlock && t.lastBlock < blocks.length && t.title.trim())
          .slice(0, 12)
        if (!topics.length) throw new Error('no topic had valid block numbers')
        return { topics }
      },
    })
    return {
      topics: result.topics.map((t, i) => ({
        title: t.title.trim().slice(0, 120),
        sourceHeading: t.sourceHeading.trim().slice(0, 120) || 'Your notes',
        sourceText: blocks.slice(t.firstBlock, t.lastBlock + 1).join('\n').slice(0, 5000),
        prerequisites: t.prerequisites.filter((p) => p >= 0 && p < i),
      })).filter((t) => t.sourceText.length >= 20),
    }
  },
})
