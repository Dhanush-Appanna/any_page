/** Voice command grammar (pure functions, unit-tested). */
export type Command =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'repeat' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'slower' }
  | { type: 'faster' }
  | { type: 'summary' }
  | { type: 'terms' }
  | { type: 'diagram' }
  | { type: 'spell'; word?: string }
  | { type: 'newPage' }
  | { type: 'question'; text: string }

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** A short utterance is a command; a long one is a question that merely contains a command word. */
const MAX_COMMAND_WORDS = 4

export function parseCommand(transcript: string): Command {
  const t = norm(transcript)
  const short = t.split(' ').length <= MAX_COMMAND_WORDS
  const has = (...phrases: string[]) => phrases.some((p) => t === p || (short && (t.startsWith(p + ' ') || t.endsWith(' ' + p))))
  const spell = /^spell (?:that|it|the word )?(.*)$/.exec(t)
  if (spell) return { type: 'spell', word: spell[1] || undefined }
  if (has('next', 'continue', 'go on', 'keep going')) return { type: 'next' }
  if (has('back', 'previous', 'go back', 'last part')) return { type: 'prev' }
  if (has('repeat', 'again', 'say that again', 'say again')) return { type: 'repeat' }
  if (has('pause', 'stop', 'quiet', 'wait')) return { type: 'pause' }
  if (has('resume', 'play', 'start reading', 'read on')) return { type: 'resume' }
  if (has('slower', 'slow down')) return { type: 'slower' }
  if (has('faster', 'speed up', 'quicker')) return { type: 'faster' }
  if (has('summary', 'summarize', 'sum up')) return { type: 'summary' }
  if (has('key words', 'key terms', 'vocabulary')) return { type: 'terms' }
  if (has('diagram', 'describe the diagram', 'read the diagram', 'picture')) return { type: 'diagram' }
  if (has('new page', 'scan again', 'take a photo', 'another page')) return { type: 'newPage' }
  return { type: 'question', text: transcript.trim() }
}

const ORDINALS: Record<string, number> = {
  a: 0, 'option a': 0, first: 0, one: 0, '1': 0, 'the first one': 0, eh: 0,
  b: 1, 'option b': 1, second: 1, two: 1, '2': 1, 'the second one': 1, be: 1, bee: 1,
  c: 2, 'option c': 2, third: 2, three: 2, '3': 2, 'the third one': 2, see: 2, sea: 2,
  d: 3, 'option d': 3, fourth: 3, four: 3, '4': 3, 'the fourth one': 3, dee: 3,
}

/** Map a spoken answer to an option index: "B", "option c", "the second one", or the answer text. */
export function parseAnswer(transcript: string, options: string[]): number | null {
  const t = norm(transcript).replace(/^(it is|it s|its|answer|the answer is|i think|i choose|choose|pick)\s+/, '')
  if (t in ORDINALS && ORDINALS[t] < options.length) return ORDINALS[t]
  const words = new Set(t.split(' ').filter(Boolean))
  let best = -1
  let bestScore = 0
  options.forEach((o, i) => {
    const ow = norm(o).split(' ').filter(Boolean)
    if (!ow.length) return
    const hits = ow.filter((w) => words.has(w)).length
    const score = hits / ow.length
    if (score > bestScore) [best, bestScore] = [i, score]
  })
  return bestScore >= 0.5 ? best : null
}
