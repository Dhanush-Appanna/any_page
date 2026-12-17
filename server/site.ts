import { ROUTES, SITE_NAME } from '../src/site/routes'
import { CSP } from './headers'

/** Public address of the site, from whichever setting the host provides. Empty when unknown (then no absolute links are published). */
export function resolveSiteUrl(env: Record<string, string | undefined>): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : ''
  const candidate = env.VITE_SITE_URL || env.SITE_URL || vercel || env.URL || env.RENDER_EXTERNAL_URL || ''
  try {
    const u = new URL(candidate.trim())
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return ''
    return u.origin + u.pathname.replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function buildSitemap(siteUrl: string, lastmod: string): string {
  const urls = Object.values(ROUTES)
    .filter((r) => r.sitemap)
    .map((r) => `  <url><loc>${siteUrl}${r.path === '/' ? '/' : r.path}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function buildRobots(siteUrl: string): string {
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', ...(siteUrl ? ['', `Sitemap: ${siteUrl}/sitemap.xml`] : []), ''].join('\n')
}

/**
 * Tags that need the site's real address: the social-card image. Left out when the address is not known.
 * The canonical link and og:url are deliberately NOT here: every page shares this one HTML file, so a fixed value would
 * name the home page as the original of every other page. The app sets them for the page being shown.
 */
export function siteUrlTags(siteUrl: string): string {
  if (!siteUrl) return ''
  return [
    `<meta property="og:image" content="${siteUrl}/og-image.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="AnyPage: study material that adapts to the student" />`,
    `<meta name="twitter:image" content="${siteUrl}/og-image.png" />`,
  ].join('\n    ')
}

/** "any_page", "/any_page" and "/any_page/" all mean "/any_page/". Empty means the site has its own domain. */
export function normalizeBase(base: string | undefined): string {
  const inner = (base ?? '').trim().replace(/^\/+|\/+$/g, '')
  return inner ? `/${inner}/` : '/'
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * One HTML file per page, for hosts that only serve files and cannot rewrite addresses (GitHub Pages serves app.html at /app).
 * Each has its own title and description, so links shared in a chat show the right page.
 */
export function buildStaticPages(indexHtml: string): Record<string, string> {
  const pages: Record<string, string> = {}
  for (const [name, r] of Object.entries(ROUTES)) {
    if (name === 'home') continue
    const title = escapeHtml(name === 'app' ? r.title : `${r.title} · ${SITE_NAME}`)
    const description = escapeHtml(r.description)
    pages[`${r.path.slice(1)}.html`] = indexHtml
      .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
      .replace(/(<meta\s+(?:property="og:title"|name="twitter:title")\s+content=")[^"]*/g, (_m, head: string) => head + title)
      .replace(/(<meta\s+(?:name="description"|property="og:description"|name="twitter:description")\s+content=")[^"]*/g, (_m, head: string) => head + description)
  }
  return pages
}

/** The content security policy as a tag, for hosts where headers cannot be set. (frame-ancestors only works as a header.) */
export function cspMetaTag(apiUrl: string): string {
  let api = ''
  try {
    api = apiUrl ? new URL(apiUrl).origin : ''
  } catch {
    /* not an address: leave it out */
  }
  const policy = CSP.split('; ')
    .filter((d) => !d.startsWith('frame-ancestors'))
    .map((d) => (api && d.startsWith('connect-src') ? `${d} ${api}` : d))
    .join('; ')
  return `<meta http-equiv="Content-Security-Policy" content="${policy}" />`
}
