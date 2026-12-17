/**
 * Where the site lives on its host. "/" on its own domain, "/any_page/" on GitHub Pages.
 * Page addresses are written without it everywhere else ("/app", "/images/x.jpg"); these helpers add and remove it.
 */
export const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'

/** "/app" -> "/any_page/app". Works for pages and for files in public/. */
export function withBase(path: string, base: string = BASE): string {
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`)
}

/** "/any_page/app" -> "/app". An address outside the site is returned unchanged. */
export function stripBase(pathname: string, base: string = BASE): string {
  const root = base.replace(/\/+$/, '')
  if (!root) return pathname
  const lower = pathname.toLowerCase()
  if (lower === root.toLowerCase()) return '/'
  return lower.startsWith(`${root.toLowerCase()}/`) ? pathname.slice(root.length) : pathname
}
