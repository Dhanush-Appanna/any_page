/**
 * The site's pages. Pure data and functions (no React, no browser APIs), so the client router,
 * the production server, the sitemap and the tests all agree on what exists.
 */

export type RouteName = 'home' | 'app' | 'privacy' | 'terms' | 'accessibility' | 'credits' | 'notfound'

export interface RouteInfo {
  path: string
  title: string
  description: string
  /** Listed in sitemap.xml. */
  sitemap: boolean
}

export const SITE_NAME = 'AnyPage'

export const ROUTES: Record<Exclude<RouteName, 'notfound'>, RouteInfo> = {
  home: {
    path: '/',
    title: 'AnyPage: study material that adapts to every student',
    description:
      'Point a phone at a textbook page, worksheet or whiteboard. AnyPage turns it into audio, clear text, a large-button quiz or calm step-by-step reading. Free, no account, with ready-made lessons for Indian schools.',
    sitemap: true,
  },
  app: {
    path: '/app',
    title: 'AnyPage app',
    description: 'Photograph a page or open a ready-made lesson, then listen, read, tap or focus in the way that works for you.',
    sitemap: true,
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy policy',
    description: 'What AnyPage does with photos, questions and saved pages. No accounts, no tracking, and nothing stored on our server.',
    sitemap: true,
  },
  terms: {
    path: '/terms',
    title: 'Terms of use',
    description: 'Plain-language terms for using AnyPage, including what the AI can and cannot be relied on for.',
    sitemap: true,
  },
  accessibility: {
    path: '/accessibility',
    title: 'Accessibility statement',
    description: 'How AnyPage is built for access, what has and has not been tested, and known limitations.',
    sitemap: true,
  },
  credits: {
    path: '/credits',
    title: 'Credits and licences',
    description: 'The open-source projects, models and fonts AnyPage is built on.',
    sitemap: true,
  },
}

export const NOT_FOUND: RouteInfo = {
  path: '/404',
  title: 'Page not found',
  description: 'That page does not exist.',
  sitemap: false,
}

/** "/privacy/" and "/privacy" are the same page; the root stays "/". */
export function normalizePath(pathname: string): string {
  let p = pathname.split(/[?#]/)[0] || '/'
  if (!p.startsWith('/')) p = '/' + p
  p = p.replace(/\/{2,}/g, '/')
  if (p.length > 1) p = p.replace(/\/+$/, '')
  return p.toLowerCase()
}

export function parseRoute(pathname: string): RouteName {
  const p = normalizePath(pathname)
  for (const [name, info] of Object.entries(ROUTES)) if (info.path === p) return name as RouteName
  return 'notfound'
}

export const KNOWN_PATHS = Object.values(ROUTES).map((r) => r.path)

export function routeInfo(name: RouteName): RouteInfo {
  return name === 'notfound' ? NOT_FOUND : ROUTES[name]
}

/** Old links looked like "#/app" and "#/". Returns the path to use instead, or null if the hash is just an in-page anchor. */
export function legacyHashToPath(hash: string): string | null {
  if (!hash.startsWith('#/')) return null
  const path = hash.slice(1)
  return path || '/'
}

export type DeepLink = 'lessons' | 'sign' | 'sample'

/** "/app?open=lessons", "/app?open=sign" and "/app?open=sample" go straight to that feature. */
export function readDeepLink(search: string): DeepLink | null {
  const v = new URLSearchParams(search).get('open')
  return v === 'lessons' || v === 'sign' || v === 'sample' ? v : null
}
