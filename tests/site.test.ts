import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { KNOWN_PATHS, NOT_FOUND, ROUTES, legacyHashToPath, normalizePath, parseRoute, readDeepLink, routeInfo } from '../src/site/routes'
import { documentTitle } from '../src/site/meta'
import { buildRobots, buildSitemap, resolveSiteUrl, siteUrlTags } from '../server/site'
import { CSP, SECURITY_HEADERS, HSTS, cacheControlFor } from '../server/headers'

describe('routes', () => {
  it('knows every page', () => {
    expect(parseRoute('/')).toBe('home')
    expect(parseRoute('/app')).toBe('app')
    expect(parseRoute('/privacy')).toBe('privacy')
    expect(parseRoute('/terms')).toBe('terms')
    expect(parseRoute('/accessibility')).toBe('accessibility')
    expect(parseRoute('/credits')).toBe('credits')
  })
  it('treats trailing slashes, case and query strings as the same page', () => {
    expect(parseRoute('/privacy/')).toBe('privacy')
    expect(parseRoute('/Privacy')).toBe('privacy')
    expect(parseRoute('/app?open=lessons')).toBe('app')
    expect(parseRoute('/terms#top')).toBe('terms')
    expect(parseRoute('//app//')).toBe('app')
    expect(normalizePath('')).toBe('/')
    expect(normalizePath('/privacy///')).toBe('/privacy')
  })
  it('anything else is not found', () => {
    for (const p of ['/nope', '/app/extra', '/privacy.html', '/api/health', '/assets/x.js', '/404']) expect(parseRoute(p)).toBe('notfound')
  })
  it('has unique paths and sensible titles and descriptions for search results', () => {
    expect(new Set(KNOWN_PATHS).size).toBe(KNOWN_PATHS.length)
    for (const r of Object.values(ROUTES)) {
      expect(r.path.startsWith('/')).toBe(true)
      expect(r.title.length).toBeGreaterThan(3)
      expect(r.title.length).toBeLessThanOrEqual(70)
      expect(r.description.length).toBeGreaterThanOrEqual(40)
      expect(r.description.length).toBeLessThanOrEqual(300)
    }
    expect(routeInfo('notfound')).toBe(NOT_FOUND)
  })
  it('builds page titles', () => {
    expect(documentTitle('privacy')).toBe('Privacy policy · AnyPage')
    expect(documentTitle('home')).toBe(ROUTES.home.title)
    expect(documentTitle('notfound')).toBe('Page not found · AnyPage')
  })
})

describe('old links and deep links', () => {
  it('turns old hash links into paths and ignores in-page anchors', () => {
    expect(legacyHashToPath('#/app')).toBe('/app')
    expect(legacyHashToPath('#/')).toBe('/')
    expect(legacyHashToPath('#/privacy')).toBe('/privacy')
    expect(legacyHashToPath('#how')).toBeNull()
    expect(legacyHashToPath('')).toBeNull()
  })
  it('reads ?open= only for the known features', () => {
    expect(readDeepLink('?open=lessons')).toBe('lessons')
    expect(readDeepLink('?open=sign')).toBe('sign')
    expect(readDeepLink('?open=sample')).toBe('sample')
    expect(readDeepLink('?open=evil')).toBeNull()
    expect(readDeepLink('')).toBeNull()
    expect(readDeepLink('?x=1&open=sign')).toBe('sign')
  })
})

describe('site address, sitemap and robots', () => {
  it('finds the site address from the settings hosts provide, and ignores junk', () => {
    expect(resolveSiteUrl({ VITE_SITE_URL: 'https://anypage.example.org/' })).toBe('https://anypage.example.org')
    expect(resolveSiteUrl({ SITE_URL: 'https://a.example' })).toBe('https://a.example')
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'anypage.vercel.app' })).toBe('https://anypage.vercel.app')
    expect(resolveSiteUrl({ URL: 'https://anypage.netlify.app/' })).toBe('https://anypage.netlify.app')
    expect(resolveSiteUrl({ VITE_SITE_URL: 'https://first.example', SITE_URL: 'https://second.example' })).toBe('https://first.example')
    expect(resolveSiteUrl({})).toBe('')
    expect(resolveSiteUrl({ SITE_URL: 'not a url' })).toBe('')
    expect(resolveSiteUrl({ SITE_URL: 'javascript:alert(1)' })).toBe('')
  })
  it('lists every page in the sitemap with absolute addresses', () => {
    const xml = buildSitemap('https://anypage.example.org', '2026-10-01')
    for (const p of KNOWN_PATHS) expect(xml).toContain(`<loc>https://anypage.example.org${p}</loc>`)
    expect(xml).toContain('<lastmod>2026-10-01</lastmod>')
    expect(xml.startsWith('<?xml')).toBe(true)
  })
  it('robots.txt keeps crawlers out of the API and points at the sitemap only when the address is known', () => {
    expect(buildRobots('')).toContain('Disallow: /api/')
    expect(buildRobots('')).not.toContain('Sitemap')
    expect(buildRobots('https://x.example')).toContain('Sitemap: https://x.example/sitemap.xml')
  })
  it('only adds the absolute social-card image when the address is known, and never a fixed canonical', () => {
    expect(siteUrlTags('')).toBe('')
    const tags = siteUrlTags('https://x.example')
    expect(tags).toContain('og:image" content="https://x.example/og-image.png"')
    // Every page shares one HTML file, so a fixed canonical would make /privacy look like a copy of the home page.
    expect(tags).not.toContain('canonical')
    expect(tags).not.toContain('og:url')
  })
})

describe('security headers', () => {
  it('lock down what a page may load but allow what the app needs', () => {
    expect(CSP).toContain("default-src 'self'")
    expect(CSP).toContain("object-src 'none'")
    expect(CSP).toContain("frame-ancestors 'none'")
    expect(CSP).toContain("'wasm-unsafe-eval'") // hand tracking runs as WebAssembly
    expect(CSP).not.toContain("'unsafe-eval'")
    expect(CSP).toMatch(/script-src 'self' 'wasm-unsafe-eval'(;|$)/) // no inline scripts, no third-party scripts
    expect(CSP).toContain('https://storage.googleapis.com') // MediaPipe hand model
  })
  it('allows the camera and microphone for this site only, and nothing else sensitive', () => {
    const pp = SECURITY_HEADERS['Permissions-Policy']
    expect(pp).toContain('camera=(self)')
    expect(pp).toContain('microphone=(self)')
    expect(pp).toContain('geolocation=()')
  })
  it('sets long caching only for hashed files and never for pages or the service worker', () => {
    expect(cacheControlFor('/assets/index-abc123.js')).toContain('immutable')
    for (const p of ['/', '/index.html', '/sw.js', '/registerSW.js', '/manifest.webmanifest', '/404.html']) expect(cacheControlFor(p)).toContain('must-revalidate')
  })
})

describe('vercel.json matches the code', () => {
  const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  const headerBlock = cfg.headers.find((h: { source: string }) => h.source === '/(.*)').headers as { key: string; value: string }[]
  const asMap = Object.fromEntries(headerBlock.map((h) => [h.key, h.value]))

  it('serves the app for every page address except the home page (which is the file itself)', () => {
    const rewritten = cfg.rewrites.map((r: { source: string; destination: string }) => {
      expect(r.destination).toBe('/index.html')
      return r.source
    })
    for (const p of KNOWN_PATHS.filter((x) => x !== '/')) expect(rewritten).toContain(p)
    expect(rewritten).not.toContain('/api/(.*)')
    expect(rewritten.length).toBe(KNOWN_PATHS.length - 1)
  })
  it('sends exactly the same security headers as the Node server, plus HSTS', () => {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) expect(asMap[k]).toBe(v)
    expect(asMap['Strict-Transport-Security']).toBe(HSTS)
  })
  it('gives the AI functions enough time and never caches the API', () => {
    expect(cfg.functions['api/*.ts'].maxDuration).toBeGreaterThanOrEqual(30)
    const api = cfg.headers.find((h: { source: string }) => h.source === '/api/(.*)')
    expect(api.headers[0].value).toBe('no-store')
  })
})
