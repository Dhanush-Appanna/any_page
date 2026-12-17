import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { handle } from './server/routes'
import { SECURITY_HEADERS } from './server/headers'
import { buildRobots, buildSitemap, buildStaticPages, cspMetaTag, normalizeBase, resolveSiteUrl, siteUrlTags } from './server/site'

/** Serves /api/analyze, /api/ask and /api/health in dev and preview, reading GEMINI_API_KEY from .env. */
function apiDevPlugin(env: Record<string, string>): Plugin {
  const mount = (server: { middlewares: { use: (fn: any) => void } }) => {
    server.middlewares.use(async (req: any, res: any, next: () => void) => {
      const m = /^\/api\/(analyze|ask|health)$/.exec((req.url ?? '').split('?')[0])
      if (!m) return next()
      const route = m[1] as 'analyze' | 'ask' | 'health'
      if (req.method !== (route === 'health' ? 'GET' : 'POST')) return next()
      let raw = ''
      for await (const chunk of req) raw += chunk
      let body: unknown = {}
      try {
        body = JSON.parse(raw || '{}')
      } catch {}
      const out = await handle(route, body, env, req.socket?.remoteAddress)
      res.statusCode = out.status
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(out.body))
    })
  }
  return { name: 'anypage-api', configureServer: mount, configurePreviewServer: mount }
}

/**
 * Adds what only the build knows: the site's real address in the social-card tags, robots.txt, sitemap.xml,
 * and a 404.html (the same app, served with a 404 status for addresses that are not pages).
 * On a files-only host it also adds one HTML file per page, and the security policy as a tag.
 */
function siteFilesPlugin(siteUrl: string, staticHost: boolean, apiUrl: string): Plugin {
  return {
    name: 'anypage-site-files',
    transformIndexHtml: (html) => {
      const out = html.replace('<!--site-url-tags-->', siteUrlTags(siteUrl))
      return staticHost ? out.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${cspMetaTag(apiUrl)}`) : out
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(siteUrl) })
        if (siteUrl) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: buildSitemap(siteUrl, new Date().toISOString().slice(0, 10)) })
        const index = bundle['index.html']
        if (index?.type !== 'asset') return
        this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
        if (staticHost) for (const [fileName, source] of Object.entries(buildStaticPages(String(index.source)))) this.emitFile({ type: 'asset', fileName, source })
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = resolveSiteUrl({ ...env })
  // "--mode github-pages" builds for a host that only serves files, under a sub-path (see .env.github-pages).
  const staticHost = mode === 'github-pages'
  const base = normalizeBase(env.BASE_PATH)
  return {
    base,
    server: { host: true },
    // Preview serves the production build, so it gets the production security headers too.
    preview: { host: true, headers: SECURITY_HEADERS },
    define: { __SITE_URL__: JSON.stringify(siteUrl), __STATIC_HOST__: JSON.stringify(staticHost) },
    plugins: [
      react(),
      apiDevPlugin(env),
      siteFilesPlugin(siteUrl, staticHost, env.VITE_API_URL ?? ''),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'AnyPage',
          short_name: 'AnyPage',
          description: 'Point at any study material and get it in the form you can use.',
          lang: 'en',
          categories: ['education'],
          start_url: `${base}app`,
          scope: base,
          display: 'standalone',
          theme_color: '#274a58',
          background_color: '#ffffff',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
          shortcuts: [
            { name: 'Browse lessons', short_name: 'Lessons', url: `${base}app?open=lessons`, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Sign language', short_name: 'Sign', url: `${base}app?open=sign`, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,json,jpg,png,ico,woff2}'],
          globIgnores: ['mediapipe/**', 'og-image.png', '404.html', ...(staticHost ? ['{app,privacy,terms,accessibility,credits}.html'] : [])],
          // Every page address opens the app shell, also when offline. The API is never answered from the cache.
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/^\/api\//],
          // Sign recognition assets are large and only needed on demand: cache them the first time they are used.
          runtimeCaching: [
            { urlPattern: ({ url }) => /\/(mediapipe|sign)\//.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'sign-assets' } },
            { urlPattern: /^https:\/\/storage\.googleapis\.com\/mediapipe-models\//, handler: 'CacheFirst', options: { cacheName: 'mediapipe-models', cacheableResponse: { statuses: [0, 200] } } },
          ],
        },
      }),
    ],
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  }
})
