import { z } from 'zod'
import { AppError, askForJson } from './_lib/claude.js'
import { route } from './_lib/route.js'

// Reads typed or clearly written text from photos. The student sees and can
// correct the text before it is used.
export default route({
  input: z.object({
    images: z.array(z.object({
      mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      data: z.string().min(100).max(1_400_000).regex(/^[A-Za-z0-9+/]+=*$/),
    })).min(1).max(3),
  }),
  material: () => [],
  async run({ images }) {
    const out = await askForJson({
      task: 'transcribe',
      maxTokens: 8000,
      schema: z.object({ text: z.string().describe('All readable text, or an empty string if none') }),
      system: `Copy out the text in these photos of notes or exam questions, in reading order.
Copy it exactly. Keep headings, numbering and marks on their own lines, and keep the indentation of code.
For a diagram or table, add a line such as "[Diagram: a binary search tree]", then give its exact structure: every node, label and value, and what connects to what. Write [unclear] where you cannot read a word. Never guess or add anything.`,
      content: [
        ...images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mediaType, data: i.data } })),
        { type: 'text', text: 'Copy out the text.' },
      ],
    })
    if (!out.text.trim()) throw new AppError(422, 'We couldn’t read any text in that photo. Try a brighter, straighter one, or paste the text.')
    return out
  },
})
