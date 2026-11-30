/** Pure helpers that make written school material sound right when read aloud. */

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

/**
 * Turn symbols into words so a speech engine says what a student would: "5/8" as "5 by 8", "÷" as "divided by",
 * "H₂O" as "H 2 O", "km/h" as "kilometres per hour", "BCE" as "B C E".
 * Text with none of these comes back unchanged (callers rely on that to keep word highlighting).
 */
export function normalizeForSpeech(text: string): string {
  let t = text
  t = t.replace(/\bkm\/h\b/g, 'kilometres per hour').replace(/\bm\/s\b/g, 'metres per second')
  t = t.replace(/°\s?C\b/g, ' degrees Celsius').replace(/(\d)\s?°/g, '$1 degrees')
  t = t.replace(/(\d)\s?%/g, '$1 percent')
  t = t.replace(/[₀-₉]+/g, (m) => ` ${[...m].map((c) => SUBSCRIPTS.indexOf(c)).join('')} `)
  t = t.replace(/²/g, ' squared').replace(/³/g, ' cubed')
  t = t.replace(/√/g, ' square root of ').replace(/→/g, ' gives ').replace(/÷/g, ' divided by ').replace(/×/g, ' times ').replace(/−/g, ' minus ')
  t = t.replace(/\s*=\s*/g, ' equals ')
  t = t.replace(/(?<=[\w)])\s*\+\s*(?=[\w(])/g, ' plus ')
  t = t.replace(/(?<![\d/])(\d+)\/(\d+)(?![\d/])/g, '$1 by $2')
  t = t.replace(/\bBCE\b/g, 'B C E').replace(/\bCE\b/g, 'C E')
  return t === text ? text : t.replace(/[ \t]{2,}/g, ' ').trim()
}

/**
 * Pick the voice language from the text itself. A Hindi lesson should be read in Hindi, and an English lesson in English,
 * whatever the language setting says (that setting is about the language of AI answers).
 */
export function detectLang(text: string, fallback: string): string {
  const letters = text.match(/\p{L}/gu) ?? []
  if (!letters.length) return fallback
  const count = (re: RegExp) => letters.filter((c) => re.test(c)).length
  const devanagari = count(/[ऀ-ॿ]/) / letters.length
  const arabic = count(/[؀-ۿ]/) / letters.length
  const latin = count(/[A-Za-z]/) / letters.length
  if (devanagari > 0.3) return 'hi-IN'
  if (arabic > 0.3) return 'ar-SA'
  const base = fallback.slice(0, 2).toLowerCase()
  if (latin > 0.7 && (base === 'hi' || base === 'ar')) return 'en-IN' // English text, but the language setting is a non-Latin one
  return fallback
}

/** Split into sentence-sized pieces (browsers silently drop long utterances). Understands the Hindi danda. */
export function splitForSpeech(text: string): string[] {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?;:।॥]+[.!?;:।॥]?/g) ?? [text]
  return parts.map((p) => p.trim()).filter(Boolean)
}
