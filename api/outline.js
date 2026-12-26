import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'
import { TOPIC_LIMIT } from './_lib/text.js'
import { teachesNothing } from '../shared/source.js'

const Outline = z.object({
  topics: z.array(z.object({
    title: z.string(),
    sourceHeading: z.string().describe('The nearest heading in the material, copied exactly. Empty if there is none.'),
    parts: z.array(z.object({
      title: z.string().describe('The one thing this card teaches, as a short specific phrase'),
      blocks: z.array(z.number().int()).describe('Numbers of the blocks that hold it'),
    })).describe('One entry per study card, in teaching order'),
  })),
  skipped: z.array(z.number().int()).describe('Blocks with nothing to learn: title pages, contents, references, admin'),
})

// Takes one section of material, already cut into blocks that know their page.
export default route({
  input: z.object({
    blocks: z.array(z.object({ page: z.number().int().min(1).nullable(), text: z.string().min(1).max(3200) })).min(1).max(400),
  }).refine((b) => b.blocks.reduce((n, x) => n + x.text.length, 0) <= 40_000, 'too long'),
  material: (b) => b.blocks.map((x) => x.text),
  async run({ blocks }) {
    const out = await askForJson({
      task: 'outline',
      maxTokens: 12_000,
      schema: Outline,
      system: `Turn the material into study topics, and each topic into small cards.
- Cover EVERYTHING a lecturer could test: definitions, conditions, each step of an algorithm, code, worked traces, diagrams, tables, formulas, complexity, comparisons and exceptions. Lecturers often test the small details, so do not merge or drop them.
- A topic is a group of closely related ideas, usually 2 to 8 cards. Give as many topics as the material needs.
- A card teaches ONE idea. Give code, each important diagram and each table its own card.
- blocks lists where the card's idea is found, usually 1 to 3 blocks. Include the diagram or code block it relies on.
- A card needs blocks that EXPLAIN its idea. A list that only names topics teaches nothing: table of contents, chapter outline, "in this chapter" list, learning objectives, index, preface, references. Put those blocks in skipped, even when they name important topics.
- Every block is either used by a card or listed in skipped.
- Titles are short and specific, such as "Why insertion at the head is O(1)", not "Introduction".`,
      content: `<material>\n${blocks.map((b, i) => `[${i}]${b.page ? ` (page ${b.page})` : ''} ${b.text}`).join('\n')}\n</material>`,
      check(r) {
        const topics = r.topics
          .map((t) => ({ ...t, parts: t.parts.map((p) => ({ title: p.title.trim(), blocks: [...new Set(p.blocks)].filter((i) => blocks[i]).sort((a, b) => a - b).slice(0, 6) })).filter((p) => p.title && p.blocks.some((i) => !teachesNothing(blocks[i].text))) }))
          .filter((t) => t.title.trim() && t.parts.length)
        if (!topics.length && r.skipped.length < blocks.length) throw new Error('no topic had cards with valid block numbers')
        return { ...r, topics }
      },
    })
    const used = new Set()
    const topics = out.topics.flatMap((t) => splitTopic(t, blocks)).map((t) => {
      t.indexes.forEach((i) => used.add(i))
      const segments = t.indexes.map((i) => blocks[i])
      return {
        title: t.title.trim().slice(0, 120),
        sourceHeading: t.sourceHeading.trim().slice(0, 120) || 'Your notes',
        sourceText: segments.map((s) => s.text).join('\n'),
        segments,
        parts: t.parts.map((p) => ({ title: p.title.slice(0, 160), segments: p.blocks.map((i) => t.indexes.indexOf(i)) })),
      }
    })
    // The code checks what was left out, so the app can say so instead of hiding it.
    const missed = blocks.filter((b, i) => !used.has(i) && b.text.length > 40)
    return { topics: topics.filter((t) => t.sourceText.length >= 20), unusedPages: [...new Set(missed.map((b) => b.page).filter(Boolean))].sort((a, b) => a - b) }
  },
})

// Keeps each topic's source small enough for later calls. A big topic becomes "(part 2)" and so on.
function splitTopic(topic, blocks) {
  const groups = []
  let current = null
  for (const part of topic.parts) {
    const size = (indexes) => indexes.reduce((n, i) => n + blocks[i].text.length + 1, 0)
    let own = part.blocks
    while (size(own) > TOPIC_LIMIT && own.length > 1) own = own.slice(0, -1)
    const together = current && [...new Set([...current.indexes, ...own])]
    if (!current || size(together) > TOPIC_LIMIT || current.parts.length >= 10) groups.push(current = { ...topic, indexes: [...own], parts: [{ ...part, blocks: own }] })
    else { current.indexes = together; current.parts.push({ ...part, blocks: own }) }
  }
  for (const g of groups) g.indexes.sort((a, b) => a - b)
  return groups.map((g, i) => (groups.length > 1 ? { ...g, title: `${topic.title.slice(0, 100)} (part ${i + 1})` } : g))
}
