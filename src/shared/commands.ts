import { normalizeForSpeech } from './speechText'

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
  // "What comes next?" is a question, not the command "next".
  const short = t.split(' ').length <= MAX_COMMAND_WORDS && !/^(what|who|why|how|when|where|which|is|are|do|does|did)\b/.test(t)
  const has = (...phrases: string[]) => phrases.some((p) => t === p || (short && (t.startsWith(p + ' ') || t.endsWith(' ' + p))))
  const spell = /^spell(?: (?:that|this|it|the word))?(?: (.+))?$/.exec(t)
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

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
/** Words that say nothing about which answer is meant ("the frog" must not match "The snake"). */
const FILLER = new Set(['a', 'an', 'the', 'is', 'it', 's', 'of', 'to', 'and', 'in', 'on'])

/** One spelling for what is printed and what is heard: "3/8", "3 by 8" and "three by eight" all become "3 by 8". */
const canon = (s: string) =>
  norm(normalizeForSpeech(s))
    .split(' ')
    .map((w) => (NUMBER_WORDS.includes(w) ? String(NUMBER_WORDS.indexOf(w)) : w === 'over' ? 'by' : w))
    .join(' ')

const LEAD_IN = /^(it is|it s|its|answer|the answer is|i think|i choose|choose|pick)\s+/

/**
 * Map a spoken answer to an option index: "B", "option c", "the second one", or the answer text.
 * If two options fit equally well it returns null, so the student is asked again instead of being marked wrong for something they did not say.
 */
export function parseAnswer(transcript: string, options: string[]): number | null {
  let t = norm(transcript)
  while (LEAD_IN.test(t)) t = t.replace(LEAD_IN, '')
  const said = canon(transcript)
  const opts = options.map(canon)
  const only = (test: (o: string) => boolean) => {
    const hits = opts.flatMap((o, i) => (o && test(o) ? [i] : []))
    return hits.length === 1 ? hits[0] : null
  }
  const exact = only((o) => o === canon(t) || o === said)
  if (exact !== null) return exact
  if (Object.hasOwn(ORDINALS, t) && ORDINALS[t] < options.length) return ORDINALS[t]
  const contained = only((o) => o.length > 1 && ` ${said} `.includes(` ${o} `))
  if (contained !== null) return contained

  const useful = (s: string) => s.split(' ').filter((w) => w && !FILLER.has(w))
  const heard = useful(canon(t))
  const scores = opts.map((o, i) => {
    const words = useful(o)
    const hits = words.filter((w) => heard.includes(w)).length
    return { i, covered: words.length ? hits / words.length : 0, score: hits ? (2 * hits) / (words.length + heard.length) : 0 }
  })
  const [best, second] = scores.filter((x) => x.covered >= 0.5).sort((a, b) => b.score - a.score)
  return best && (!second || best.score > second.score) ? best.i : null
}
