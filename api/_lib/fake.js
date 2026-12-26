// Made-up replies for "npm run dev:practice". They follow the real shapes so every
// screen can be tested for free. They are not lessons, and never run in production.
export function fakeReply(task, content) {
  const text = typeof content === 'string' ? content : ''
  const heading = /<material[^>]*>\n([\s\S]*?)\n<\/material>/.exec(text)?.[1] ?? ''
  if (task === 'outline') {
    const count = (text.match(/^\[\d+\]/gm) ?? []).length
    return {
      topics: Array.from({ length: Math.min(count, 4) }, (_, i) => ({ title: `Practice topic ${i + 1}`, sourceHeading: `Part ${i + 1}`, parts: [{ title: `First idea of topic ${i + 1}`, blocks: [i] }, { title: `Second idea of topic ${i + 1}`, blocks: [i] }] })),
      skipped: [],
    }
  }
  if (task === 'pages') {
    const seen = content.map((c) => /^Page (\d+)\. Text already read:\n<material>\n([\s\S]*)\n<\/material>/.exec(c.text ?? '')).filter(Boolean)
    return { pages: seen.map(([, n, had]) => ({ page: Number(n), text: had === '(empty)' ? `Practice text, as if read from page ${n}. A real reply would copy the words on the page.` : '', figures: [{ kind: 'Diagram', title: `practice diagram on page ${n}`, content: 'Practice description of a diagram.' }] })) }
  }
  if (task === 'teach') {
    const n = (/already tried: (.*)/.exec(text)?.[1] ?? 'none') === 'none' ? 1 : text.split('already tried: ')[1].split('\n')[0].split(',').length + 1
    return {
      card: `**Practice card ${n}.** This is stand-in text, not a real lesson. Your notes say: ${heading.slice(0, 120)}`,
      keyTerm: 'practice', checkQuestion: `Practice question ${n}: which option is right?`,
      correctOption: 'This one is right', wrongOptions: ['Not this one', 'Nor this one', 'Not this either'],
      hints: ['Practice hint one.', 'Practice hint two: read the options.'], expectedPoints: ['Practice point one', 'Practice point two'], usedBlocks: [Number(/\(blocks (\d+)/.exec(text)?.[1] ?? 0)],
    }
  }
  if (task === 'style') {
    const lines = text.split('<figures>')[0].split('\n').filter((l) => l.trim().length > 14 && !l.startsWith('<') && !l.startsWith('['))
    const figures = [...text.matchAll(/^\[Figure (\d+)\] on page/gm)].map((m) => Number(m[1]))
    return {
      questions: lines.map((l, i) => ({
        figures: i === 0 ? figures : [], text: l, type: /distinguish|compare|difference/i.test(l) ? 'compare' : /define|what is/i.test(l) ? 'define' : 'explain',
        verb: /[a-z]{4,}/i.exec(l)?.[0].toLowerCase() ?? '', parts: /\(b\)/.test(l) ? 2 : 1, marks: Number(/(\d+) marks/.exec(l)?.[1]) || null,
      })),
      structure: 'Practice text: how the questions are built.', difficulty: 'Practice text: the thinking they need.',
    }
  }
  if (task === 'questions') {
    const styled = text.includes('<past_questions>')
    const count = (text.match(/<material/g) ?? []).length
    return {
      questions: Array.from({ length: 4 }, (_, i) => ({
        question: styled ? `Practice question ${i + 1} in your lecturer’s style: (a) distinguish, (b) explain.` : `Practice question ${i + 1}: what is this topic?`,
        type: styled ? 'compare' : 'define', marks: styled ? 10 : 5, markingPoints: ['Practice point one', 'Practice point two'],
        topicIndexes: [i % count], styleReason: styled ? 'Practice reason.' : '',
      })),
    }
  }
  if (task === 'past') return { covered: !/not covered/i.test(text), topicIndexes: [0], markingPoints: ['Practice point one', 'Practice point two'], marks: 10 }
  if (task === 'answer') return { answer: 'Practice model answer.' }
  if (task === 'mark') return { feedback: 'Practice feedback. A real reply would comment on your answer.', pointsHit: [0] }
  if (task === 'transcribe') return { text: 'Practice text, as if read from your photo.\n\nIt has two short paragraphs so that you can test the next step without cost.' }
  return { hint: `Practice hint for ${task}.` }
}
