import { corsHeaders } from './cors'
import { handle, type ApiRoute } from './routes'
import { SECURITY_HEADERS } from './headers'

const MAX_BODY_BYTES = 6_000_000

const JSON_HEADERS: Record<string, string> = {
  ...SECURITY_HEADERS,
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}

export interface NetlifyContext {
  ip?: string
}

function readNetlifyEnv(key: 'GEMINI_API_KEY' | 'GEMINI_MODEL' | 'ALLOWED_ORIGINS'): string | undefined {
  const netlify = (globalThis as { Netlify?: { env?: { get?: (k: string) => string | undefined } } }).Netlify
  return netlify?.env?.get?.(key) ?? process.env[key]
}

/** Wraps the shared API handler as a Netlify Functions v2 Web Request/Response handler. */
export function netlifyHandler(route: ApiRoute) {
  const method = route === 'health' ? 'GET' : 'POST'
  return async function handler(req: Request, context?: NetlifyContext): Promise<Response> {
    const base = { ...JSON_HEADERS, ...corsHeaders(req.headers.get('origin'), readNetlifyEnv('ALLOWED_ORIGINS')) }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base })
    if (req.method !== method) {
      return new Response(JSON.stringify({ error: `${method} only` }), {
        status: 405,
        headers: { ...base, Allow: method },
      })
    }

    const declaredLen = Number(req.headers.get('content-length') ?? '0')
    if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ error: 'That image is too large. Try a smaller photo.' }), {
        status: 413,
        headers: base,
      })
    }

    let body: unknown = {}
    if (method === 'POST') {
      let raw = ''
      try {
        raw = await req.text()
      } catch {
        return new Response(JSON.stringify({ error: 'Could not read request body.' }), {
          status: 400,
          headers: base,
        })
      }
      if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
        return new Response(JSON.stringify({ error: 'That image is too large. Try a smaller photo.' }), {
          status: 413,
          headers: base,
        })
      }
      try {
        body = JSON.parse(raw || '{}')
      } catch {
        return new Response(JSON.stringify({ error: 'That request could not be understood.' }), {
          status: 400,
          headers: base,
        })
      }
    }

    const ip =
      context?.ip?.trim() ||
      String(req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown')
        .split(',')[0]
        .trim()

    const env = {
      GEMINI_API_KEY: readNetlifyEnv('GEMINI_API_KEY'),
      GEMINI_MODEL: readNetlifyEnv('GEMINI_MODEL'),
    }
    const out = await handle(route, body, env, ip)
    return new Response(JSON.stringify(out.body), {
      status: out.status,
      headers: { ...base, ...(out.headers ?? {}) },
    })
  }
}
