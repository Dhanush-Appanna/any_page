import { corsHeaders } from './cors'
import { handle, type ApiRoute } from './routes'

/** Wraps the shared API handler as a Vercel serverless function. Set GEMINI_API_KEY (and optionally GEMINI_MODEL) in the project's environment variables. */
export function vercelHandler(route: ApiRoute) {
  const method = route === 'health' ? 'GET' : 'POST'
  return async function handler(req: any, res: any) {
    res.setHeader('Cache-Control', 'no-store')
    for (const [k, v] of Object.entries(corsHeaders(req.headers.origin, process.env.ALLOWED_ORIGINS))) res.setHeader(k, v)
    if (req.method === 'OPTIONS') return res.status(204).end()
    if (req.method !== method) {
      res.setHeader('Allow', method)
      return res.status(405).json({ error: `${method} only` })
    }
    // Vercel sets x-forwarded-for to the real client address.
    const ip = String(req.headers['x-forwarded-for'] ?? req.headers['x-real-ip'] ?? 'unknown').split(',')[0].trim()
    const out = await handle(route, req.body, process.env, ip)
    for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v)
    res.status(out.status).json(out.body)
  }
}
