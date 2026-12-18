import { AI_AVAILABLE, API_URL } from '../site/config'
import { parsePageModel, type PageModel } from './pageModel'

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!AI_AVAILABLE) throw new Error('Reading new photos is not switched on for this site. The sample page and every built-in lesson work fully.')
  let res: Response
  try {
    res = await fetch(API_URL + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('No internet connection. Open a saved page or try a demo page.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Server error ${res.status}`)
  return data as T
}

export async function analyzePhoto(imageBase64: string, language?: string): Promise<PageModel> {
  const raw = await post<unknown>('/api/analyze', { imageBase64, mimeType: 'image/jpeg', language })
  return parsePageModel(raw)
}

export async function askPage(page: PageModel, question: string): Promise<string> {
  const { answer } = await post<{ answer: string }>('/api/ask', { page, question })
  return answer
}

/** Question words and other small words: they appear everywhere, so they must not decide which part of the page is "closest". */
const COMMON = new Set(
  'what who why how when where which is are was were do does did can the a an and or of in on to for from with about tell me mean means meaning define explain this that it क्या है हैं का की के को में से कौन किसे कहते बताओ और यह'.split(' '),
)
const wordsOf = (s: string) => s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []

/** Answers from the page itself (used when the AI cannot be reached): a ready-made answer, a key word's meaning, or the closest sentence. */
export function askOffline(page: PageModel, question: string): string {
  const asked = wordsOf(question)
  const useful = asked.filter((w) => !COMMON.has(w))
  const words = useful.length ? useful : asked
  // Whole words, allowing endings ("producer" finds "producers").
  const hits = (text: string) => {
    const have = wordsOf(text)
    return words.filter((w) => have.some((h) => h === w || (w.length > 3 && h.length > 3 && (h.startsWith(w) || w.startsWith(h))))).length
  }

  const faq = page.faq.map((f) => ({ f, score: hits(f.question) / (words.length || 1), extra: wordsOf(f.question).length })).sort((a, b) => b.score - a.score || a.extra - b.extra)[0]
  if (faq && faq.score >= 0.75) return faq.f.answer

  const q = ` ${asked.join(' ')} `
  const term = page.keyTerms
    .filter((k) => k.definition && q.includes(` ${wordsOf(k.term).join(' ')}`))
    .sort((a, b) => b.term.length - a.term.length)[0]
  if (term && words.length <= wordsOf(term.term).length) return `${term.term}: ${term.definition}`

  const candidates = [
    ...page.figures.map((f) => f.spokenDescription),
    ...page.blocks.filter((b) => b.type !== 'heading').map((b) => b.text),
    ...page.keyTerms.map((k) => `${k.term}: ${k.definition}`),
  ]
  let best = ''
  let bestScore = 0
  for (const c of candidates) {
    const score = hits(c)
    if (score > bestScore) [best, bestScore] = [c, score]
  }
  const sorry = AI_AVAILABLE ? "I can't reach the AI right now" : 'I can only answer from this page'
  return bestScore ? `${sorry}, so here is the closest part of the page. ${best}` : `${sorry}, and I can't find that on the page.`
}
