import { FIGURE_TAG } from '../../shared/source.js'

export const TOPIC_LIMIT = 8000
export const squash = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
// A question without its number, marks or punctuation, for spotting copies.
export const bareQuestion = (s) => squash(String(s).replace(/^\s*\(?\d+[.)]\s*/, '').replace(/[([]\s*\d+\s*marks?\s*[)\]]/gi, ''))
// Code does not count towards the length of a card.
export const wordCount = (s) => s.replace(/```[\s\S]*?(```|$)/g, ' ').trim().split(/\s+/).filter(Boolean).length
export const attr = (s) => String(s).replace(/[<>"]/g, '')
export const hasFigure = (text) => FIGURE_TAG.test(text)
