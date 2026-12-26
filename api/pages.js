import { z } from 'zod'
import { askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'

const KINDS = ['Diagram', 'Chart', 'Table', 'Code', 'Formula', 'Picture']
const Pages = z.object({
  pages: z.array(z.object({
    page: z.number().int(),
    text: z.string().describe('All text on the page if "text already read" is empty for it, otherwise an empty string'),
    figures: z.array(z.object({
      kind: z.enum(KINDS),
      title: z.string().describe('What it shows, in a few words'),
      content: z.string().describe('Everything needed to study it without seeing it'),
    })),
  })),
})

// Looks at PDF pages as pictures, to catch what plain text extraction misses.
export default route({
  input: z.object({
    pages: z.array(z.object({
      page: z.number().int().min(1),
      text: z.string().max(8000),
      image: z.string().min(100).max(1_200_000).regex(/^[A-Za-z0-9+/]+=*$/),
    })).min(1).max(4),
  }),
  material: () => [],
  async run({ pages }) {
    const asked = new Map(pages.map((p) => [p.page, p]))
    return askForJson({
      task: 'pages',
      maxTokens: 10_000,
      schema: Pages,
      system: `You are given pages of lecture material as pictures, with the text already read from each one.
Report what that text misses, so a student can be taught and tested on it.
- Diagram: give the exact structure. Name every node, label, value, pointer and arrow, and what connects to what, such as "root 8; left child 3; right child 10; 3 has children 1 and 6". For a sequence, describe each stage in order.
- Code: copy it exactly, line by line, with its indentation. Include code whose layout is lost in the text already read.
- Table: one row per line, cells separated by " | ". Chart: axes, series and values. Formula: write it out in plain text.
- Picture: only if it teaches something. Ignore logos, decoration, page numbers and photos of people.
- If the text already read is empty, put all the page's text in "text", exactly, with its line breaks.
- Never guess. Write [unclear] for anything you cannot read. Return one entry per page, with no figures if nothing is missing.`,
      content: [
        ...pages.flatMap((p) => [
          { type: 'text', text: `Page ${p.page}. Text already read:\n<material>\n${p.text || '(empty)'}\n</material>` },
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.image } },
        ]),
        { type: 'text', text: 'Report each page.' },
      ],
      check: (r) => ({
        pages: r.pages.filter((p) => asked.has(p.page)).map((p) => ({
          page: p.page,
          text: asked.get(p.page).text.trim() ? '' : p.text.slice(0, 8000),
          figures: p.figures.filter((f) => f.content.trim()).slice(0, 8).map((f) => ({ kind: f.kind, title: f.title.replace(/[\]\n]/g, ' ').trim().slice(0, 120), content: f.content.slice(0, 2800) })),
        })),
      }),
    })
  },
})
