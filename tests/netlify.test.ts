import { existsSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { netlifyHandler } from '../server/netlify'
import { resetRateLimit } from '../server/gemini'
import { HSTS, SECURITY_HEADERS } from '../server/headers'
import { KNOWN_PATHS } from '../src/site/routes'
import analyzeFn, { config as analyzeConfig } from '../netlify/functions/analyze'
import askFn, { config as askConfig } from '../netlify/functions/ask'
import healthFn, { config as healthConfig } from '../netlify/functions/health'

describe('netlify.toml matches the code', () => {
  const raw = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8')

  it('routes every known app and policy page to /index.html with status 200', () => {
    for (const p of KNOWN_PATHS.filter((x) => x !== '/')) {
      const pattern = new RegExp(`\\[\\[redirects\\]\\][\\s\\S]*?from\\s*=\\s*"${p}"[\\s\\S]*?to\\s*=\\s*"/index\\.html"[\\s\\S]*?status\\s*=\\s*200`)
      expect(raw, p).toMatch(pattern)
    }
  })

  it('sends the same security headers and HSTS on /* plus required caching headers', () => {
    for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, 'Strict-Transport-Security': HSTS })) {
      expect(raw, k).toContain(`${k} = "${v}"`)
    }
    expect(raw).toContain('for = "/assets/*"')
    expect(raw).toContain('Cache-Control = "public, max-age=31536000, immutable"')
    expect(raw).toContain('for = "/sw.js"')
    expect(raw).toContain('Cache-Control = "public, max-age=0, must-revalidate"')
    expect(raw).toContain('for = "/api/*"')
    expect(raw).toContain('Cache-Control = "no-store"')
  })

  it('configures each Netlify function on its matching /api route', () => {
    expect(existsSync(new URL('../netlify/functions/analyze.ts', import.meta.url))).toBe(true)
    expect(analyzeConfig.path).toBe('/api/analyze')
    expect(askConfig.path).toBe('/api/ask')
    expect(healthConfig.path).toBe('/api/health')
  })
})

describe('Netlify Functions adapter', () => {
  let savedKey: string | undefined

  beforeEach(() => {
    resetRateLimit()
    savedKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
  })

  afterEach(() => {
    if (savedKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = savedKey
  })

  it('serves /api/health on GET and rejects POST with 405', async () => {
    const ok = await healthFn(new Request('https://example.netlify.app/api/health', { method: 'GET' }), { ip: '1.2.3.4' })
    expect(ok.status).toBe(200)
    expect(ok.headers.get('cache-control')).toBe('no-store')
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) expect(ok.headers.get(k), k).toBe(v)
    expect(await ok.json()).toEqual({ ok: true, ai: false })

    const wrong = await healthFn(new Request('https://example.netlify.app/api/health', { method: 'POST' }))
    expect(wrong.status).toBe(405)
    expect(wrong.headers.get('allow')).toBe('GET')
  })

  it('enforces POST, valid JSON, and size limits on /api/analyze and /api/ask', async () => {
    const getAnalyze = await analyzeFn(new Request('https://example.netlify.app/api/analyze', { method: 'GET' }))
    expect(getAnalyze.status).toBe(405)
    expect(getAnalyze.headers.get('allow')).toBe('POST')

    const badJson = await askFn(new Request('https://example.netlify.app/api/ask', { method: 'POST', body: '{bad' }))
    expect(badJson.status).toBe(400)
    expect(((await badJson.json()) as { error: string }).error).toBeTruthy()

    const tooBig = await netlifyHandler('analyze')(
      new Request('https://example.netlify.app/api/analyze', {
        method: 'POST',
        headers: { 'content-length': '6500000' },
        body: '{}',
      }),
    )
    expect(tooBig.status).toBe(413)
  })

  it('uses context.ip cleanly for rate limiting', async () => {
    const req = () =>
      new Request('https://example.netlify.app/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ imageBase64: 'A'.repeat(500) }),
      })
    let last: Response | undefined
    for (let i = 0; i < 9; i++) last = await analyzeFn(req(), { ip: '198.51.100.10' })
    expect(last!.status).toBe(429)
    expect(Number(last!.headers.get('retry-after'))).toBeGreaterThan(0)

    const other = await analyzeFn(req(), { ip: '198.51.100.11' })
    expect(other.status).not.toBe(429)
  })
})
