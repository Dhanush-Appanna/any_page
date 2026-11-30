/**
 * HTTP headers for the published site. One source of truth, used by the Node server,
 * the Vite preview server and (checked by a test) vercel.json.
 */

/**
 * What the page is allowed to load.
 * - 'wasm-unsafe-eval' lets the hand-tracking model (WebAssembly) run, and nothing else evaluates code.
 * - storage.googleapis.com is where MediaPipe publishes the hand-landmark model file.
 * - styles allow inline because the interface sets some sizes and colours from settings.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self' https://storage.googleapis.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // The camera and microphone are used by this site only, and only after the person allows them.
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()',
}

/** Only sent over https. */
export const HSTS = 'max-age=31536000; includeSubDomains'

const REVALIDATE = 'public, max-age=0, must-revalidate'

/** How long browsers may keep a file. Hashed build files never change, so they are kept for a year. */
export function cacheControlFor(pathname: string): string {
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable'
  if (pathname === '/sw.js' || pathname === '/registerSW.js' || pathname === '/manifest.webmanifest' || pathname.endsWith('.html') || pathname === '/') return REVALIDATE
  if (pathname === '/robots.txt' || pathname === '/sitemap.xml') return 'public, max-age=3600'
  return 'public, max-age=86400'
}
