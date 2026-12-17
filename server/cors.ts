/**
 * Lets a copy of the site on another address (for example GitHub Pages) use this API.
 * Only the exact addresses listed in ALLOWED_ORIGINS are accepted, so other sites cannot spend the AI quota from a browser.
 */
export function corsHeaders(origin: string | null | undefined, allowed: string | undefined): Record<string, string> {
  const list = (allowed ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  if (!list.length) return {}
  if (!origin || !list.includes(origin)) return { Vary: 'Origin' }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
