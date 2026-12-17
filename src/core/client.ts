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

/** Offline-friendly fallback answer: keyword search over the page (used when the network is down). */
export function askOffline(page: PageModel, question: string): string {
  const words = question.toLowerCase().split(/\W+/).filter((w) => w.length > 2)
  const overlap = (text: string) => words.filter((w) => text.toLowerCase().includes(w)).length / (words.length || 1)
  const faq = page.faq.map((f) => ({ f, score: overlap(f.question) })).sort((a, b) => b.score - a.score)[0]
  if (faq && faq.score >= 0.75) return faq.f.answer
  const candidates = [
    ...page.figures.map((f) => f.spokenDescription),
    ...page.blocks.map((b) => b.text),
    ...page.keyTerms.map((k) => `${k.term}: ${k.definition}`),
  ]
  let best = ''
  let bestScore = 0
  for (const c of candidates) {
    const score = words.filter((w) => c.toLowerCase().includes(w)).length
    if (score > bestScore) [best, bestScore] = [c, score]
  }
  return bestScore ? `I can't reach the AI right now, so here is the closest part of the page. ${best}` : "I can't reach the AI right now, and I can't find that on the page."
}
