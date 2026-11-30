import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handle, MAX_IMAGE_CHARS } from '../server/routes'
import { rateLimit, resetRateLimit, ApiError } from '../server/gemini'

const ENV = { GEMINI_API_KEY: 'test-key-not-real' }
const IMAGE = { imageBase64: 'A'.repeat(500), mimeType: 'image/jpeg' }

const geminiReply = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 })
const geminiError = (status: number, body = 'upstream said something with details and a key name') => new Response(body, { status })

beforeEach(() => {
  resetRateLimit()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('analyze', () => {
  it('turns a Gemini answer into a page', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply(JSON.stringify({ title: 'Plants', blocks: [{ id: 'b1', type: 'paragraph', text: 'Plants make food.' }] }))))
    const r = await handle('analyze', IMAGE, ENV, 'ip-1')
    expect(r.status).toBe(200)
    expect((r.body as { title: string }).title).toBe('Plants')
  })

  it('never shows a student the upstream error text, but logs it for the operator', async () => {
    for (const status of [400, 401, 403, 404, 500]) {
      resetRateLimit()
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiError(status)))
      const r = await handle('analyze', IMAGE, ENV, 'ip-2')
      const msg = (r.body as { error: string }).error
      expect(r.status, String(status)).toBeGreaterThanOrEqual(502)
      expect(msg).not.toMatch(/gemini|upstream|key name|details|\d{3}/i)
      expect(msg.length).toBeGreaterThan(10)
    }
    expect(console.error).toHaveBeenCalled()
  })

  it('asks for a clearer photo when the AI cannot read the image', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiError(400)))
    expect(((await handle('analyze', IMAGE, ENV, 'ip-3')).body as { error: string }).error).toMatch(/clearer photo/i)
  })

  it('says the AI is busy after retrying a rate-limited call, and does not hang', async () => {
    vi.useFakeTimers()
    const f = vi.fn().mockResolvedValue(geminiError(429))
    vi.stubGlobal('fetch', f)
    const pending = handle('analyze', IMAGE, ENV, 'ip-4')
    await vi.advanceTimersByTimeAsync(10_000)
    const r = await pending
    expect(r.status).toBe(429)
    expect((r.body as { error: string }).error).toMatch(/busy/i)
    expect(f).toHaveBeenCalledTimes(3)
  })

  it('recovers when a retry succeeds', async () => {
    vi.useFakeTimers()
    const f = vi.fn().mockResolvedValueOnce(geminiError(503)).mockResolvedValueOnce(geminiReply(JSON.stringify({ title: 'Back', blocks: [] })))
    vi.stubGlobal('fetch', f)
    const pending = handle('analyze', IMAGE, ENV, 'ip-5')
    await vi.advanceTimersByTimeAsync(5_000)
    expect((await pending).status).toBe(200)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('reports a network failure and a timeout in plain words', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))
    const net = await handle('analyze', IMAGE, ENV, 'ip-6')
    expect(net.status).toBe(502)
    expect((net.body as { error: string }).error).toMatch(/could not reach/i)

    resetRateLimit()
    const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeout))
    const slow = await handle('analyze', IMAGE, ENV, 'ip-7')
    expect(slow.status).toBe(504)
    expect((slow.body as { error: string }).error).toMatch(/too long/i)
  })

  it('gives a useful message when the AI answer is not understandable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply('this is not json at all')))
    const r = await handle('analyze', IMAGE, ENV, 'ip-8')
    expect(r.status).toBe(502)
    expect((r.body as { error: string }).error).toMatch(/photo again/i)
  })

  it('checks the image before using any quota', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect((await handle('analyze', {}, ENV, 'ip-9')).status).toBe(400)
    expect((await handle('analyze', { imageBase64: 'A'.repeat(MAX_IMAGE_CHARS + 1) }, ENV, 'ip-9')).status).toBe(413)
    expect((await handle('analyze', { ...IMAGE, mimeType: 'text/html' }, ENV, 'ip-9')).status).toBe(415)
    expect(f).not.toHaveBeenCalled()
  })
})

describe('ask', () => {
  it('answers from the page and strips markdown so it can be read aloud', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply('The **snake** eats the frog.')))
    const r = await handle('ask', { page: { title: 'Food chain', blocks: [] }, question: 'What eats the frog?' }, ENV, 'ip-10')
    expect(r.status).toBe(200)
    expect((r.body as { answer: string }).answer).toBe('The snake eats the frog.')
  })
  it('needs a question', async () => {
    expect((await handle('ask', { page: {}, question: '' }, ENV, 'ip-11')).status).toBe(400)
    expect((await handle('ask', undefined, ENV, 'ip-11')).status).toBe(400)
  })
  it('rejects a nonsense page with a 400, not a crash', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply('ok')))
    const r = await handle('ask', { page: 'nonsense', question: 'hi' }, ENV, 'ip-12')
    expect(r.status).toBe(400)
  })
})

describe('health', () => {
  it('says whether the AI is configured, and nothing more', async () => {
    expect((await handle('health', undefined, ENV)).body).toEqual({ ok: true, ai: true })
    expect((await handle('health', undefined, {})).body).toEqual({ ok: true, ai: false })
  })
  it('is never rate limited', async () => {
    for (let i = 0; i < 50; i++) expect((await handle('health', undefined, ENV, 'same-ip')).status).toBe(200)
  })
})

describe('rate limit', () => {
  it('allows a handful of photos a minute and more questions', () => {
    for (let i = 0; i < 8; i++) rateLimit('a', 'analyze')
    expect(() => rateLimit('a', 'analyze')).toThrow(ApiError)
    for (let i = 0; i < 20; i++) rateLimit('b', 'ask')
    expect(() => rateLimit('b', 'ask')).toThrow(ApiError)
  })
  it('counts photos and questions separately, and each visitor separately', () => {
    for (let i = 0; i < 8; i++) rateLimit('c', 'analyze')
    expect(() => rateLimit('c', 'ask')).not.toThrow()
    expect(() => rateLimit('d', 'analyze')).not.toThrow()
  })
  it('lets people back in after a minute, and says how long to wait', () => {
    const t0 = 1_000_000
    for (let i = 0; i < 8; i++) rateLimit('e', 'analyze', t0)
    let err: ApiError | undefined
    try {
      rateLimit('e', 'analyze', t0 + 10_000)
    } catch (e) {
      err = e as ApiError
    }
    expect(err?.status).toBe(429)
    expect(err?.retryAfter).toBeGreaterThan(40)
    expect(err?.retryAfter).toBeLessThanOrEqual(60)
    expect(() => rateLimit('e', 'analyze', t0 + 61_000)).not.toThrow()
  })
})
