/** Anything that can be underlined in text and explained: a key word, or a non-literal phrase. */
export interface TermLike {
  term: string
  definition: string
  emoji?: string
  /** True for idioms and metaphors (shown as "not literal"), false/absent for key words. */
  figurative?: boolean
}

export type Segment<T extends TermLike = TermLike> = { text: string; term?: T }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Split text into plain and highlighted segments (longest terms win, case-insensitive, whole words, plurals allowed). */
export function highlightTerms<T extends TermLike>(text: string, terms: T[]): Segment<T>[] {
  const usable = terms.filter((t) => t.term.trim().length > 1).sort((a, b) => b.term.length - a.term.length)
  if (!usable.length) return [{ text }]
  const word = String.raw`[\p{L}\p{N}]`
  const alternatives = usable.map((t) => escape(t.term.trim())).join('|')
  const re = new RegExp(`(?<!${word})(${alternatives})(?:e?s)?(?!${word})`, 'giu')
  const out: Segment<T>[] = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0
    if (i > last) out.push({ text: text.slice(last, i) })
    const term = usable.find((t) => t.term.trim().toLowerCase() === m[1].toLowerCase())
    out.push({ text: m[0], term })
    last = i + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}

/**
 * The list of things to underline: key words, plus (when the student wants it) idioms and metaphors with their plain meanings.
 * If a phrase is both (like "food chain"), the "not literal" explanation wins the underline, because a literal reader
 * is more likely to be confused by it. The key word still gets its own pill under the step.
 */
export function buildTerms(
  keyTerms: { term: string; definition: string; emoji?: string }[],
  figurative: { phrase: string; meaning: string }[],
  literalHelp: boolean,
): TermLike[] {
  const figs: TermLike[] = literalHelp
    ? figurative.filter((f) => f.phrase.trim() && f.meaning.trim()).map((f) => ({ term: f.phrase, definition: f.meaning, figurative: true }))
    : []
  const taken = new Set(figs.map((f) => f.term.trim().toLowerCase()))
  return [...keyTerms.filter((k) => !taken.has(k.term.trim().toLowerCase())), ...figs]
}
