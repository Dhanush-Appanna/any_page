import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { stripBase, withBase } from './base'
import { legacyHashToPath, normalizePath, parseRoute, readDeepLink, type DeepLink, type RouteName } from './routes'

/**
 * A very small history-API router: real URLs like /app and /privacy (no "#/").
 * The server sends the same page for every known URL, and this decides what to show.
 */

const NAV_EVENT = 'anypage:navigate'

/** The deep-link flags the app reads on arrival. Same mechanism the site buttons always used. */
const FLAG: Record<DeepLink, string> = { lessons: 'anypage:open-lessons', sign: 'anypage:open-sign', sample: 'anypage:open-sample' }

/** Turns "/app?open=lessons" into the flag the app understands, and removes the query so a refresh does not repeat it. */
function consumeDeepLink(): void {
  const link = readDeepLink(window.location.search)
  if (!link) return
  try {
    sessionStorage.setItem(FLAG[link], '1')
  } catch {
    /* private mode: the app still opens, the student just taps the button */
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('open')
  window.history.replaceState(null, '', url.pathname + url.search + url.hash)
}

/** Run once before the first render: old "#/app" links keep working, and deep links are turned into flags. */
export function startRouter(): void {
  const legacy = legacyHashToPath(window.location.hash)
  if (legacy) window.history.replaceState(null, '', withBase(legacy))
  if (parseRoute(stripBase(window.location.pathname)) === 'app') consumeDeepLink()
}

/** Scrolls to the element named by the URL fragment, or to the top. Smoothly within a page, instantly when arriving from another one. */
function scrollToHash(hash: string, smooth = false) {
  const behavior: ScrollBehavior = smooth ? 'smooth' : 'instant'
  let id = hash.replace(/^#/, '')
  try {
    id = decodeURIComponent(id)
  } catch {
    /* a broken address such as "#%": use it as it is */
  }
  const el = id ? document.getElementById(id) : null
  if (el) el.scrollIntoView({ behavior })
  else window.scrollTo({ top: 0, behavior })
}

/** `to` is a page address without the base path, for example "/app?open=lessons". */
export function navigate(to: string): void {
  const url = new URL(withBase(to), window.location.origin)
  const samePath = normalizePath(url.pathname) === normalizePath(window.location.pathname)
  const next = url.pathname + url.search + url.hash
  if (next !== window.location.pathname + window.location.search + window.location.hash) window.history.pushState(null, '', next)
  if (parseRoute(stripBase(url.pathname)) === 'app') consumeDeepLink()
  window.dispatchEvent(new Event(NAV_EVENT))
  // Wait for the new page to render, then land in the right place.
  requestAnimationFrame(() => {
    scrollToHash(url.hash, samePath)
    if (!samePath && !url.hash) focusMain()
  })
}

/** After moving to a new page, put keyboard and screen-reader focus at the start of its content. */
function focusMain() {
  const main = document.querySelector<HTMLElement>('main')
  main?.focus({ preventScroll: true })
}

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  window.addEventListener(NAV_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(NAV_EVENT, onChange)
  }
}

const getPath = () => window.location.pathname

export function useRoute(): RouteName {
  const path = useSyncExternalStore(subscribe, getPath, () => withBase('/'))
  return parseRoute(stripBase(path))
}

/** Back and forward buttons also land on the right section. */
export function useHashScroll(route: RouteName) {
  useEffect(() => {
    const onPop = () => requestAnimationFrame(() => scrollToHash(window.location.hash, true))
    window.addEventListener('popstate', onPop)
    if (window.location.hash) requestAnimationFrame(() => scrollToHash(window.location.hash))
    return () => window.removeEventListener('popstate', onPop)
  }, [route])
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string }

/** A normal link that does not reload the page. Middle-click, ctrl-click and "open in new tab" still work. */
export function Link({ to, onClick, ...rest }: LinkProps) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return
    e.preventDefault()
    navigate(to)
  }
  return <a {...rest} href={withBase(to)} onClick={handle} />
}
