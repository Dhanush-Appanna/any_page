import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { handle } from './server/routes'
import { SECURITY_HEADERS } from './server/headers'
import { buildRobots, buildSitemap, resolveSiteUrl, siteUrlTags } from './server/site'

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
 */
function siteFilesPlugin(siteUrl: string): Plugin {
  return {
    name: 'anypage-site-files',
    transformIndexHtml: (html) => html.replace('<!--site-url-tags-->', siteUrlTags(siteUrl)),
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(siteUrl) })
        if (siteUrl) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: buildSitemap(siteUrl, new Date().toISOString().slice(0, 10)) })
        const index = bundle['index.html']
        if (index && index.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = resolveSiteUrl({ ...env })
  return {
    server: { host: true },
    // Preview serves the production build, so it gets the production security headers too.
    preview: { host: true, headers: SECURITY_HEADERS },
    define: { __SITE_URL__: JSON.stringify(siteUrl) },
    plugins: [
      react(),
      apiDevPlugin(env),
      siteFilesPlugin(siteUrl),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          id: '/',
          name: 'AnyPage',
          short_name: 'AnyPage',
          description: 'Point at any study material and get it in the form you can use.',
          lang: 'en',
          categories: ['education'],
          start_url: '/app',
          scope: '/',
          display: 'standalone',
          theme_color: '#4338ca',
          background_color: '#ffffff',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
          shortcuts: [
            { name: 'Browse lessons', short_name: 'Lessons', url: '/app?open=lessons', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Sign language', short_name: 'Sign', url: '/app?open=sign', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,json,jpg,png,ico,woff2}'],
          globIgnores: ['mediapipe/**', 'og-image.png', '404.html'],
          // Every page address opens the app shell, also when offline. The API is never answered from the cache.
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          // Sign recognition assets are large and only needed on demand: cache them the first time they are used.
          runtimeCaching: [
            { urlPattern: ({ url }) => url.pathname.startsWith('/mediapipe/') || url.pathname.startsWith('/sign/'), handler: 'CacheFirst', options: { cacheName: 'sign-assets' } },
            { urlPattern: /^https:\/\/storage\.googleapis\.com\/mediapipe-models\//, handler: 'CacheFirst', options: { cacheName: 'mediapipe-models', cacheableResponse: { statuses: [0, 200] } } },
          ],
        },
      }),
    ],
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  }
})
