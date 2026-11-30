/** Shows text word by word and lights up the word being spoken (read-along). */
export function wordSpans(text: string): { word: string; start: number }[] {
  const out: { word: string; start: number }[] = []
  const normalized = text.replace(/\s+/g, ' ')
  for (const m of normalized.matchAll(/\S+/g)) out.push({ word: m[0], start: m.index ?? 0 })
  return out
}

/** Index of the word being spoken at character position `charIndex`, or -1. */
export function activeWordIndex(words: { start: number }[], charIndex: number): number {
  if (charIndex < 0) return -1
  let active = -1
  for (let i = 0; i < words.length; i++) if (words[i].start <= charIndex) active = i
  return active
}

export function ReadAlong({ text, charIndex }: { text: string; charIndex: number }) {
  const words = wordSpans(text)
  const active = activeWordIndex(words, charIndex)
  return (
    <>
      {words.map((w, i) => (
        <span key={i} className={i === active ? 'ra-word ra-on' : 'ra-word'}>
          {w.word}{' '}
        </span>
      ))}
    </>
  )
}
