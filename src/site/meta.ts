import { useEffect } from 'react'
import { SITE_NAME, routeInfo, type RouteName } from './routes'
import { SITE_URL } from './config'

function setMeta(selector: string, attr: 'content' | 'href', value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector)
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

const metaTag = (key: 'name' | 'property', name: string) => () => {
  const m = document.createElement('meta')
  m.setAttribute(key, name)
  return m
}

/** "Privacy policy · AnyPage". The home page and the app already have complete titles. */
export function documentTitle(route: RouteName): string {
  const info = routeInfo(route)
  return route === 'home' || route === 'app' ? info.title : `${info.title} · ${SITE_NAME}`
}

/** Keeps the title, description, canonical address and social-card tags in step with the page being shown. */
export function usePageMeta(route: RouteName, jsonLd?: object) {
  useEffect(() => {
    const info = routeInfo(route)
    const title = documentTitle(route)
    const base = SITE_URL || window.location.origin
    const url = route === 'notfound' ? '' : base + info.path

    document.title = title
    setMeta('meta[name="description"]', 'content', info.description, metaTag('name', 'description'))
    setMeta('meta[property="og:title"]', 'content', title, metaTag('property', 'og:title'))
    setMeta('meta[property="og:description"]', 'content', info.description, metaTag('property', 'og:description'))
    setMeta('meta[name="twitter:title"]', 'content', title, metaTag('name', 'twitter:title'))
    setMeta('meta[name="twitter:description"]', 'content', info.description, metaTag('name', 'twitter:description'))
    setMeta('meta[name="robots"]', 'content', route === 'notfound' ? 'noindex' : 'index, follow', metaTag('name', 'robots'))

    // Only publish an address when we know the real one, otherwise a preview link could be advertised as the canonical page.
    if (SITE_URL && url) {
      setMeta('link[rel="canonical"]', 'href', url, () => {
        const l = document.createElement('link')
        l.rel = 'canonical'
        return l
      })
      setMeta('meta[property="og:url"]', 'content', url, metaTag('property', 'og:url'))
    }

    document.getElementById('page-jsonld')?.remove()
    if (jsonLd) {
      const s = document.createElement('script')
      s.type = 'application/ld+json'
      s.id = 'page-jsonld'
      s.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(s)
    }
    return () => document.getElementById('page-jsonld')?.remove()
  }, [route, jsonLd])
}
