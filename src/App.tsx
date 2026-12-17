import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { usePrefs } from './shared/prefs'
import { stopSpeaking } from './shared/speech'
import { setEarconsMuted } from './shared/earcons'
import { Landing } from './site/Landing'
import { AccessibilityPage, CreditsPage, NotFoundPage, PrivacyPage, TermsPage } from './site/Docs'
import { SiteShell } from './site/SiteChrome'
import { useHashScroll, useRoute } from './site/router'
import { documentTitle, usePageMeta } from './site/meta'
import { HOME_JSON_LD } from './site/structuredData'
import { withBase } from './site/base'
import type { RouteName } from './site/routes'

const loadApp = () => import('./AppView')
/** The app is a separate download, fetched when someone heads for it (or opens it). */
const AppView = lazy(loadApp)

/** Tells screen-reader users which page they have arrived at (focus also moves to the page's main content). */
function RouteAnnouncer({ route }: { route: RouteName }) {
  const [text, setText] = useState('')
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setText(documentTitle(route))
  }, [route])
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {text}
    </p>
  )
}

function SitePage({ route }: { route: RouteName }) {
  if (route === 'home') return <Landing />
  return (
    <SiteShell>
      {route === 'privacy' && <PrivacyPage />}
      {route === 'terms' && <TermsPage />}
      {route === 'accessibility' && <AccessibilityPage />}
      {route === 'credits' && <CreditsPage />}
      {route === 'notfound' && <NotFoundPage />}
    </SiteShell>
  )
}

export function App() {
  const route = useRoute()
  usePageMeta(route, route === 'home' ? HOME_JSON_LD : undefined)
  useHashScroll(route)
  const { lens, calm, tint, sounds, contrast, dyslexiaFont, targets, spacing, textScale } = usePrefs()

  // Reflect the lens on <body> so each lens gets its own theme (set here, before the app has downloaded, so there is no flash of the wrong colours).
  useEffect(() => {
    if (route === 'app') document.body.dataset.lens = lens ?? 'welcome'
    else {
      document.body.dataset.lens = 'home'
      stopSpeaking()
    }
  }, [lens, route])

  // Display settings apply to the whole site and app through attributes on <body> and one variable on <html>.
  useEffect(() => {
    const b = document.body.dataset
    b.calm = calm ? 'on' : 'off'
    b.tint = tint
    b.contrast = contrast ? 'on' : 'off'
    b.font = dyslexiaFont ? 'easy' : 'default'
    b.targets = targets
    b.spacing = spacing
    document.documentElement.style.setProperty('--text-scale', String(textScale))
    setEarconsMuted(calm || !sounds)
  }, [calm, tint, contrast, dyslexiaFont, targets, spacing, textScale, sounds])

  // Start downloading the app as soon as someone hovers, touches or tabs to a link that opens it, so it is ready by the time they click.
  useEffect(() => {
    if (route === 'app') return
    const warm = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(`a[href^="${withBase('/app')}"]`)) void loadApp()
    }
    const events = ['pointerover', 'pointerdown', 'focusin'] as const
    for (const ev of events) document.addEventListener(ev, warm, { passive: true })
    return () => {
      for (const ev of events) document.removeEventListener(ev, warm)
    }
  }, [route])

  if (route !== 'app')
    return (
      <>
        <RouteAnnouncer route={route} />
        <SitePage route={route} />
      </>
    )

  return (
    <Suspense
      fallback={
        <p role="status" style={{ padding: '2rem', color: 'var(--text)' }}>
          Loading AnyPage…
        </p>
      }
    >
      <AppView />
    </Suspense>
  )
}
