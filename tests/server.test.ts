import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createAppServer } from '../server/node'
import { resetRateLimit } from '../server/gemini'
import { SECURITY_HEADERS } from '../server/headers'

let dir: string
let server: Server
let base: string
let proxied: Server
let proxiedBase: string

const INDEX = '<!doctype html><html><head><title>AnyPage</title></head><body><div id="root"></div>' + '<!-- padding -->'.repeat(100) + '</body></html>'
const NOT_FOUND_PAGE = INDEX.replace('AnyPage', 'AnyPage 404 page')
const JS = 'console.log("hello");'.repeat(400)

function listen(s: Server): Promise<string> {
  return new Promise((resolve) => s.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)))
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'anypage-dist-'))
  mkdirSync(join(dir, 'assets'))
  mkdirSync(join(dir, 'mediapipe', 'wasm'), { recursive: true })
  writeFileSync(join(dir, 'index.html'), INDEX)
  writeFileSync(join(dir, '404.html'), NOT_FOUND_PAGE)
  writeFileSync(join(dir, 'assets', 'index-abc123.js'), JS)
  writeFileSync(join(dir, 'sw.js'), 'self.addEventListener("fetch",()=>{})'.repeat(40))
  writeFileSync(join(dir, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg">' + '<g/>'.repeat(200) + '</svg>')
  writeFileSync(join(dir, 'mediapipe', 'wasm', 'm.wasm'), Buffer.alloc(5000, 7))
  writeFileSync(join(dir, 'secret.txt'), 'outside')
  // A file next to the build folder that must never be reachable.
  writeFileSync(join(dir, '..', 'anypage-outside.txt'), 'private')
  server = createAppServer({ distDir: dir, env: {} })
  proxied = createAppServer({ distDir: dir, env: {}, trustProxy: true })
  base = await listen(server)
  proxiedBase = await listen(proxied)
})

afterAll(async () => {
  await new Promise((r) => server.close(r))
  await new Promise((r) => proxied.close(r))
  rmSync(dir, { recursive: true, force: true })
  rmSync(join(dir, '..', 'anypage-outside.txt'), { force: true })
})

beforeEach(() => resetRateLimit())

const get = (path: string, headers: Record<string, string> = {}, root = base) => fetch(root + path, { headers, redirect: 'manual' })

describe('pages', () => {
  it('serves the app for every known page address with a 200', async () => {
    for (const p of ['/', '/app', '/privacy', '/terms', '/accessibility', '/credits']) {
      const r = await get(p)
      expect(r.status, p).toBe(200)
      expect(r.headers.get('content-type')).toContain('text/html')
      expect(await r.text()).toContain('<div id="root">')
    }
  })
  it('answers an unknown address with a real 404 (and the app, so it can show its own page)', async () => {
    const r = await get('/definitely-not-a-page')
    expect(r.status).toBe(404)
    expect(await r.text()).toContain('AnyPage 404 page')
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('answers a missing file with a plain 404, not the app', async () => {
    const r = await get('/assets/missing-file.js')
    expect(r.status).toBe(404)
    expect(r.headers.get('content-type')).toContain('text/plain')
  })
  it('redirects to the one canonical address per page', async () => {
    for (const [from, to] of [
      ['/privacy/', '/privacy'],
      ['/Privacy', '/privacy'],
      ['/APP/', '/app'],
    ]) {
      const r = await get(from)
      expect(r.status, from).toBe(308)
      expect(r.headers.get('location')).toBe(to)
    }
  })
  it('keeps the query string working on the app address', async () => {
    expect((await get('/app?open=lessons')).status).toBe(200)
  })
  it('rejects methods other than GET and HEAD for pages', async () => {
    const r = await fetch(base + '/privacy', { method: 'POST' })
    expect(r.status).toBe(405)
    expect(r.headers.get('allow')).toContain('GET')
    expect((await fetch(base + '/privacy', { method: 'HEAD' })).status).toBe(200)
  })
})

describe('security', () => {
  it('sends the security headers on pages, files, errors and the API', async () => {
    for (const p of ['/', '/icon.svg', '/nope', '/assets/missing.js', '/api/health', '/api/zzz']) {
      const r = await get(p)
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) expect(r.headers.get(k), `${p} ${k}`).toBe(v)
    }
  })
  it('does not serve files outside the build folder', async () => {
    for (const p of ['/../anypage-outside.txt', '/%2e%2e/anypage-outside.txt', '/..%2fanypage-outside.txt', '/assets/..%5c..%5canypage-outside.txt']) {
      const r = await fetch(base + p, { redirect: 'manual' })
      expect(r.status, p).toBeGreaterThanOrEqual(400)
      expect(await r.text()).not.toContain('private')
    }
  })
  it('rejects broken addresses', async () => {
    expect((await fetch(base + '/%E0%A4%A')).status).toBe(400)
    expect((await fetch(base + '/a%00b')).status).toBe(400)
  })
  it('sends HSTS only when the request came in over https (behind a trusted proxy)', async () => {
    expect((await get('/', {}, proxiedBase)).headers.get('strict-transport-security')).toBeNull()
    expect((await get('/', { 'x-forwarded-proto': 'https' }, proxiedBase)).headers.get('strict-transport-security')).toContain('max-age=')
    // Without a trusted proxy the header is ignored, so it cannot be faked.
    expect((await get('/', { 'x-forwarded-proto': 'https' })).headers.get('strict-transport-security')).toBeNull()
  })
})

describe('files', () => {
  it('uses the right content types, including WebAssembly (needed for streaming compile)', async () => {
    expect((await get('/assets/index-abc123.js')).headers.get('content-type')).toContain('text/javascript')
    expect((await get('/icon.svg')).headers.get('content-type')).toBe('image/svg+xml')
    expect((await get('/mediapipe/wasm/m.wasm')).headers.get('content-type')).toBe('application/wasm')
  })
  it('caches hashed files for a year, and pages and the service worker never', async () => {
    expect((await get('/assets/index-abc123.js')).headers.get('cache-control')).toContain('immutable')
    expect((await get('/')).headers.get('cache-control')).toContain('must-revalidate')
    expect((await get('/sw.js')).headers.get('cache-control')).toContain('must-revalidate')
  })
  it('compresses text files with brotli or gzip, and the content survives', async () => {
    const br = await fetch(base + '/assets/index-abc123.js', { headers: { 'accept-encoding': 'br' } })
    expect(br.headers.get('content-encoding')).toBe('br')
    expect(await br.text()).toBe(JS) // fetch() has already decoded it
    // fetch() decodes gzip itself, so read the raw bytes with a low-level request instead.
    const http = await import('node:http')
    const raw = await new Promise<{ enc: string | undefined; body: Buffer }>((resolve, reject) => {
      http.get(base + '/assets/index-abc123.js', { headers: { 'accept-encoding': 'gzip' } }, (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => resolve({ enc: res.headers['content-encoding'], body: Buffer.concat(chunks) }))
      }).on('error', reject)
    })
    expect(raw.enc).toBe('gzip')
    expect(gunzipSync(raw.body).toString()).toBe(JS)
    expect(raw.body.length).toBeLessThan(JS.length / 5)
  })
  it('sends files uncompressed when the browser does not ask for compression', async () => {
    const r = await fetch(base + '/assets/index-abc123.js', { headers: { 'accept-encoding': 'identity' } })
    expect(r.headers.get('content-encoding')).toBeNull()
    expect(await r.text()).toBe(JS)
  })
  it('answers 304 when the browser already has the current file', async () => {
    const first = await get('/icon.svg')
    const etag = first.headers.get('etag')!
    expect(etag).toBeTruthy()
    const again = await get('/icon.svg', { 'if-none-match': etag })
    expect(again.status).toBe(304)
    expect(await again.text()).toBe('')
  })
})

describe('api', () => {
  const post = (path: string, body: unknown, headers: Record<string, string> = {}, root = base) =>
    fetch(root + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })

  it('reports health without revealing any secret', async () => {
    const r = await get('/api/health')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, ai: false })
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('knows which method each route wants', async () => {
    const r = await get('/api/analyze')
    expect(r.status).toBe(405)
    expect(r.headers.get('allow')).toBe('POST')
    expect((await post('/api/health', {})).status).toBe(405)
    expect((await post('/api/nothing', {})).status).toBe(404)
  })
  it('rejects bad JSON and oversized bodies politely', async () => {
    const bad = await post('/api/ask', '{not json')
    expect(bad.status).toBe(400)
    expect((await bad.json()).error).toBeTruthy()
    const huge = await post('/api/analyze', { imageBase64: 'A'.repeat(7_000_000) }).catch(() => null)
    // The server closes the connection after refusing; a client that sees the reply must see a 413.
    if (huge) expect(huge.status).toBe(413)
    // ...and the server carries on normally afterwards.
    expect((await get('/api/health')).status).toBe(200)
  })
  it('validates photos before spending any AI quota', async () => {
    expect((await post('/api/analyze', {})).status).toBe(400)
    expect((await post('/api/analyze', { imageBase64: 'A'.repeat(4_300_000) })).status).toBe(413)
    expect((await post('/api/analyze', { imageBase64: 'A'.repeat(500), mimeType: 'application/pdf' })).status).toBe(415)
    expect((await post('/api/ask', { question: '   ', page: {} })).status).toBe(400)
  })
  it('explains a missing AI key in plain words without leaking setting names', async () => {
    const r = await post('/api/analyze', { imageBase64: 'A'.repeat(500) })
    expect(r.status).toBe(503)
    const { error } = (await r.json()) as { error: string }
    expect(error).toMatch(/not set up/i)
    expect(error).not.toMatch(/GEMINI|API_KEY|env/i)
  })
  it('limits photos per visitor and says how long to wait', async () => {
    let last: Response | undefined
    for (let i = 0; i < 9; i++) last = await post('/api/analyze', { imageBase64: 'A'.repeat(500) })
    expect(last!.status).toBe(429)
    expect(Number(last!.headers.get('retry-after'))).toBeGreaterThan(0)
  })
  it('counts visitors by their real address behind a trusted proxy, and cannot be fooled without one', async () => {
    // Without a trusted proxy, changing X-Forwarded-For does not give a visitor a fresh allowance.
    let last: Response | undefined
    for (let i = 0; i < 9; i++) last = await post('/api/analyze', { imageBase64: 'A'.repeat(500) }, { 'x-forwarded-for': `10.0.0.${i}` })
    expect(last!.status).toBe(429)
    resetRateLimit()
    // Behind a trusted proxy, different clients get their own allowance.
    for (let i = 0; i < 9; i++) last = await post('/api/analyze', { imageBase64: 'A'.repeat(500) }, { 'x-forwarded-for': '203.0.113.5' }, proxiedBase)
    expect(last!.status).toBe(429)
    const other = await post('/api/analyze', { imageBase64: 'A'.repeat(500) }, { 'x-forwarded-for': '203.0.113.99' }, proxiedBase)
    expect(other.status).toBe(503)
  })
})
