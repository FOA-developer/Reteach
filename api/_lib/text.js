// Splits material into numbered blocks. The AI picks block numbers and the app
// copies the text, so a topic's source is always the student's exact words.
export function toBlocks(text) {
  const blocks = []
  let current = ''
  const push = () => { if (current.trim()) blocks.push(current.trim()); current = '' }
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (!line.trim()) { push(); continue }
    if (current.length + line.length > 500) push()
    // A single very long line is cut at sentence ends.
    const pieces = line.length > 700 ? line.match(/.{1,500}(?:[.!?]\s|$)|.{1,500}/g) : [line]
    for (const piece of pieces) {
      if (current && current.length + piece.length > 500) push()
      current += (current ? '\n' : '') + piece.trim()
    }
  }
  push()
  return blocks
}

export const squash = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
// A question without its number, marks or punctuation, for spotting copies.
export const bareQuestion = (s) => squash(String(s).replace(/^\s*\(?\d+[.)]\s*/, '').replace(/[([]\s*\d+\s*marks?\s*[)\]]/gi, ''))
export const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length
