import { analyzeImage, askAboutPage, rateLimit, ApiError, type GeminiEnv } from './gemini'
import { parsePageModel } from '../src/core/pageModel'

export interface RouteResult {
  status: number
  body: unknown
  headers?: Record<string, string>
}

export type ApiRoute = 'analyze' | 'ask' | 'health'

/** The largest base64 image we accept. Vercel rejects request bodies over 4.5 MB, so stay just under it and give a clear message instead. */
export const MAX_IMAGE_CHARS = 4_200_000

/** Framework-agnostic handler used by Vercel functions, the Node server and the Vite dev server. */
export async function handle(route: ApiRoute, body: any, env: GeminiEnv, ip = 'local'): Promise<RouteResult> {
  try {
    if (route === 'health') return { status: 200, body: { ok: true, ai: Boolean(env.GEMINI_API_KEY) }, headers: { 'Cache-Control': 'no-store' } }
    rateLimit(ip, route)
    if (route === 'analyze') {
      const { imageBase64, mimeType = 'image/jpeg', language } = body ?? {}
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) throw new ApiError(400, 'No image received.')
      if (imageBase64.length > MAX_IMAGE_CHARS) throw new ApiError(413, 'That image is too large. Try a smaller photo.')
      if (!/^image\/(jpeg|png|webp)$/.test(String(mimeType))) throw new ApiError(415, 'Please use a JPEG, PNG or WebP image.')
      return { status: 200, body: await analyzeImage(env, imageBase64, mimeType, typeof language === 'string' ? language.slice(0, 40) : undefined) }
    }
    const { page, question } = body ?? {}
    if (typeof question !== 'string' || !question.trim()) throw new ApiError(400, 'No question received.')
    let model
    try {
      model = parsePageModel(page)
    } catch {
      throw new ApiError(400, 'That page could not be understood.')
    }
    const answer = await askAboutPage(env, model, question.slice(0, 500))
    return { status: 200, body: { answer } }
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.detail) console.error(`[api:${route}] ${e.status} ${e.detail}`)
      return { status: e.status, body: { error: e.message }, headers: e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : undefined }
    }
    console.error(`[api:${route}] unexpected`, e instanceof Error ? e.stack ?? e.message : e)
    return { status: 500, body: { error: 'Something went wrong on the server. Please try again.' } }
  }
}
