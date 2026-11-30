/**
 * Server-side Gemini calls. Shared by the Vercel functions in /api and the Vite dev middleware,
 * so the API key never reaches the browser.
 */
import { parsePageModel, type PageModel } from '../src/core/pageModel'

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export interface GeminiEnv {
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
}

/** `message` is safe to show to a student. `detail` is for the server log only (it can mention the upstream service). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public detail?: string,
    /** Seconds the caller should wait before trying again (sent as a Retry-After header). */
    public retryAfter?: number,
  ) {
    super(message)
  }
}

const ANALYZE_PROMPT = `You are the reading engine of AnyPage, an app that makes study material accessible to disabled children (blind, deaf, and motor-impaired students).
You are given a photo of a textbook page, worksheet, diagram, or classroom whiteboard. Return ONE JSON object describing it, exactly in this shape:

{
  "title": string,                       // short title of the page
  "subject": string,                     // e.g. "Biology"
  "language": string,                    // BCP-47 code of the page text, e.g. "en"
  "readingLevel": string,                // e.g. "Grade 5"
  "blocks": [                            // EVERYTHING on the page in true reading order
    { "id": "b1", "type": "heading|paragraph|list|equation|table|figure|handwriting",
      "text": string,                    // text as printed (list items separated by "\\n"); for figures, the caption
      "spoken": string,                  // how it should be SPOKEN aloud: expand equations ("x squared plus three x equals ten"), abbreviations, tables row by row. Empty string if identical to text.
      "figureId": string }               // only for type "figure": id of the matching entry in "figures"
  ],
  "figures": [                           // every diagram, chart, map, or picture that carries meaning
    { "id": "f1", "kind": "food-chain|cycle|labeled-diagram|flowchart|graph|map|table|other",
      "title": string,
      "nodes": [ { "id": "n1", "label": string } ],           // in left-to-right / start-to-end order
      "edges": [ { "from": "n1", "to": "n2", "label": string } ], // label like "is eaten by"; "" if none
      "spokenDescription": string,       // written to be HEARD by a blind child: what kind of diagram it is, then walk through it in order using plain words, e.g. "A food chain with four steps: grass, which is eaten by the grasshopper, which is eaten by the frog, which is eaten by the snake."
      "altText": string,                 // one short sentence
      "confidence": number }             // 0..1, how sure you are you read the diagram correctly
  ],
  "keyTerms": [ { "term": string, "definition": string, "emoji": string } ],   // 3-8 important terms, child-friendly definitions, plus ONE emoji that pictures the term
  "figurative": [                        // idioms, metaphors, similes, sarcasm or other NON-LITERAL phrases that actually appear on the page (and common ones inside names like "food chain" if they could confuse a literal reader). [] if none.
    { "phrase": string,                  // exactly as written on the page
      "meaning": string }                // what it really means, in plain literal words, one short sentence
  ],
  "summary": [ string, string, string ],                       // exactly 3 short bullet points
  "plainLanguage": string,               // the page's main ideas rewritten in very simple English, short sentences, for a child who reads English as a second language
  "quiz": [                              // 4-6 multiple-choice questions grounded ONLY in this page
    { "question": string, "options": [string, string, string, string], "correctIndex": number,
      "hint": string, "explanation": string }
  ],
  "warnings": [ string ]                 // anything cropped, blurry, illegible, or uncertain, e.g. "The bottom of the page is cut off."
}

Rules:
- Read handwriting too. Never invent content that is not on the page. If something is unreadable, say so in "warnings".
- Keep answers short and child-friendly. Options in quiz questions must be short (under 8 words) and only one may be correct.
- Output JSON only.`

const ASK_PROMPT = `You are AnyPage's voice tutor for a disabled student. Answer the student's question using ONLY the page below.
- Reply in 1-3 short spoken sentences, plain words, no markdown, no lists, no symbols. It will be read aloud.
- If the page does not contain the answer, say so honestly ("The page doesn't say.") - never guess.
- If you are unsure, say "I'm not certain".
- Mention where the answer came from when helpful ("From the diagram...", "In the second paragraph...").
- Reply in the same language as the question.`

function config(env: GeminiEnv) {
  const key = env.GEMINI_API_KEY
  if (!key) throw new ApiError(503, 'Reading new photos is not set up on this site yet. The built-in lessons and your saved pages still work.', 'GEMINI_API_KEY is not set')
  return { key, model: env.GEMINI_MODEL || 'gemini-3.5-flash' }
}

const ATTEMPT_TIMEOUT_MS = 40_000
/** Do not start another try after this long, so the whole request stays inside a serverless time limit. */
const RETRY_BUDGET_MS = 25_000

async function generate(env: GeminiEnv, body: unknown): Promise<string> {
  const { key, model } = config(env)
  const started = Date.now()
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response
    try {
      res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
      })
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
      throw new ApiError(timedOut ? 504 : 502, timedOut ? 'The AI took too long to answer. Please try again.' : 'Could not reach the AI service. Please try again in a moment.', String(e))
    }
    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[]
      }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      if (!text) throw new ApiError(502, 'The AI returned nothing. Try again.')
      return text
    }
    const detail = `Gemini ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`
    // Free tier: back off on rate limit / overload, otherwise fail fast.
    if ((res.status === 429 || res.status === 503) && Date.now() - started < RETRY_BUDGET_MS && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
      continue
    }
    if (res.status === 429 || res.status === 503) throw new ApiError(429, 'The AI is very busy right now. Wait a few seconds and try again, or open a built-in lesson.', detail)
    if (res.status === 400) throw new ApiError(502, 'The AI could not read that. Try a clearer photo.', detail)
    if (res.status === 401 || res.status === 403 || res.status === 404) throw new ApiError(503, 'The AI service is not available on this site right now. Please try again later.', detail)
    throw new ApiError(502, 'The AI service had a problem. Please try again in a moment.', detail)
  }
  throw new ApiError(429, 'The AI is very busy right now. Wait a few seconds and try again.')
}

export async function analyzeImage(env: GeminiEnv, imageBase64: string, mimeType: string, targetLanguage?: string): Promise<PageModel> {
  const langNote = targetLanguage
    ? `\nWrite title, spoken, spokenDescription, altText, keyTerms, summary, plainLanguage, quiz, and warnings in this language: ${targetLanguage}. Keep "text" exactly as printed.`
    : ''
  const text = await generate(env, {
    contents: [
      {
        role: 'user',
        parts: [{ text: ANALYZE_PROMPT + langNote }, { inline_data: { mime_type: mimeType, data: imageBase64 } }],
      },
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  })
  try {
    return parsePageModel(text)
  } catch {
    throw new ApiError(502, 'The AI answer could not be understood. Try taking the photo again.')
  }
}

export async function askAboutPage(env: GeminiEnv, page: PageModel, question: string): Promise<string> {
  const context = JSON.stringify({
    title: page.title,
    blocks: page.blocks.map((b) => ({ id: b.id, type: b.type, text: b.text })),
    figures: page.figures.map((f) => ({ id: f.id, title: f.title, description: f.spokenDescription, edges: f.edges, nodes: f.nodes })),
    keyTerms: page.keyTerms,
  })
  const text = await generate(env, {
    system_instruction: { parts: [{ text: ASK_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: `PAGE:\n${context}\n\nSTUDENT QUESTION: ${question}` }] }],
    generationConfig: { temperature: 0.2 },
  })
  return text.replace(/[*_#`]/g, '').trim()
}

// ---- tiny per-IP rate limit (best-effort; serverless instances are ephemeral) ----
const hits = new Map<string, number[]>()
const LIMITS: Record<string, number> = { analyze: 8, ask: 20 }
const WINDOW_MS = 60_000

/** Each photo costs an AI call, so photos are limited more tightly than questions. */
export function rateLimit(ip: string, route: 'analyze' | 'ask' = 'ask', now = Date.now()) {
  const key = `${route}:${ip}`
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] >= WINDOW_MS) hits.delete(k)
  if (recent.length > LIMITS[route]) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000))
    throw new ApiError(429, 'Too many requests. Please wait a moment and try again.', undefined, retryAfter)
  }
}

/** Test helper. */
export function resetRateLimit() {
  hits.clear()
}
