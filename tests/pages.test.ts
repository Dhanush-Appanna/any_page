import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { stripBase, withBase } from '../src/site/base'
import { KNOWN_PATHS, parseRoute } from '../src/site/routes'
import { buildStaticPages, cspMetaTag, normalizeBase } from '../server/site'
import { corsHeaders } from '../server/cors'
import { netlifyHandler } from '../server/netlify'

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

describe('running under a sub-path (GitHub Pages)', () => {
  const base = '/any_page/'
  it('adds and removes the base path', () => {
    expect(withBase('/app', base)).toBe('/any_page/app')
    expect(withBase('/', base)).toBe('/any_page/')
    expect(withBase('/app', '/')).toBe('/app')
    for (const p of KNOWN_PATHS) expect(stripBase(withBase(p, base), base)).toBe(p)
  })
  it('finds the right page with or without a trailing slash, and in any letter case', () => {
    expect(parseRoute(stripBase('/any_page', base))).toBe('home')
    expect(parseRoute(stripBase('/any_page/', base))).toBe('home')
    expect(parseRoute(stripBase('/Any_Page/privacy/', base))).toBe('privacy')
    expect(parseRoute(stripBase('/any_page/nope', base))).toBe('notfound')
    expect(stripBase('/any_page_two/app', base)).toBe('/any_page_two/app')
  })
  it('accepts the base path however it is written', () => {
    for (const v of ['any_page', '/any_page', 'any_page/', ' /any_page/ ']) expect(normalizeBase(v)).toBe(base)
    for (const v of [undefined, '', '/']) expect(normalizeBase(v)).toBe('/')
  })
})

describe('files for a host that cannot rewrite addresses', () => {
  const pages = buildStaticPages(indexHtml)
  it('makes one file for every page except the home page', () => {
    expect(Object.keys(pages).sort()).toEqual(KNOWN_PATHS.filter((p) => p !== '/').map((p) => `${p.slice(1)}.html`).sort())
  })
  it('gives each its own title and description, in the page and in the share card', () => {
    const html = pages['privacy.html']
    expect(html).toContain('<title>Privacy policy · AnyPage</title>')
    expect(html).toContain('property="og:title" content="Privacy policy · AnyPage"')
    expect(html.match(/What AnyPage does with photos/g)).toHaveLength(3)
    expect(html).toContain('src="/src/main.tsx"')
  })
  it('carries the security policy as a tag, and only opens it to the API that was configured', () => {
    expect(cspMetaTag('')).toContain("script-src 'self' 'wasm-unsafe-eval';")
    expect(cspMetaTag('')).not.toContain('frame-ancestors')
    expect(cspMetaTag('https://api.example/x')).toContain('connect-src \'self\' https://storage.googleapis.com https://api.example;')
    expect(cspMetaTag('not a url')).toBe(cspMetaTag(''))
  })
})

describe('API shared with a site on another address', () => {
  const site = 'https://dhanush-appanna.github.io'
  it('is closed unless an address is listed, and then open to that address only', () => {
    expect(corsHeaders(site, undefined)).toEqual({})
    expect(corsHeaders('https://evil.example', site)['Access-Control-Allow-Origin']).toBeUndefined()
    expect(corsHeaders(`${site}.evil.example`, site)['Access-Control-Allow-Origin']).toBeUndefined()
    expect(corsHeaders(site, `https://a.example, ${site}/`)['Access-Control-Allow-Origin']).toBe(site)
  })
  it('answers the browser check before a request', async () => {
    const before = process.env.ALLOWED_ORIGINS
    process.env.ALLOWED_ORIGINS = site
    try {
      const res = await netlifyHandler('ask')(new Request('https://api.example/api/ask', { method: 'OPTIONS', headers: { origin: site } }))
      expect(res.status).toBe(204)
      expect(res.headers.get('access-control-allow-origin')).toBe(site)
    } finally {
      if (before === undefined) delete process.env.ALLOWED_ORIGINS
      else process.env.ALLOWED_ORIGINS = before
    }
  })
})
