import type { ReactNode } from 'react'
import { Link } from './router'
import { CONTACT_EMAIL, LAST_UPDATED, OPERATOR } from './config'
import { SITE_NAME } from './routes'
import { withBase } from './base'

type DocKey = 'privacy' | 'terms' | 'accessibility' | 'credits'

const TABS: { key: DocKey; label: string; to: string }[] = [
  { key: 'privacy', label: 'Privacy', to: '/privacy' },
  { key: 'terms', label: 'Terms', to: '/terms' },
  { key: 'accessibility', label: 'Accessibility', to: '/accessibility' },
  { key: 'credits', label: 'Credits', to: '/credits' },
]

const HERO: Record<DocKey, { title: string; intro: string; img: string; alt: string }> = {
  privacy: {
    title: 'Privacy',
    intro: 'No accounts, no trackers, and your pages stay on your device.',
    img: withBase('/images/capture-scan.jpg'),
    alt: 'Hands framing a textbook page',
  },
  terms: {
    title: 'Terms',
    intro: 'Simple rules for using AnyPage safely.',
    img: withBase('/images/lessons-books.jpg'),
    alt: 'School books and study icons',
  },
  accessibility: {
    title: 'Accessibility',
    intro: 'Built around WCAG 2.2 AA principles — flexible for every learner.',
    img: withBase('/images/calm-breathe.jpg'),
    alt: 'Calm clouds and eucalyptus leaves',
  },
  credits: {
    title: 'Credits',
    intro: 'Open-source software, models, and fonts powering AnyPage.',
    img: withBase('/images/hero-study.jpg'),
    alt: 'Student learning with AnyPage',
  },
}

const Contact = () =>
  CONTACT_EMAIL ? (
    <p>
      Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
    </p>
  ) : (
    <p>Questions? Ask the school or person hosting this site.</p>
  )

const Who = () => <>{OPERATOR || 'the person or school hosting this site'}</>

function InfoLayout({ active, children }: { active: DocKey; children: ReactNode }) {
  const h = HERO[active]
  return (
    <article className="doc">
      <div className="container narrow">
        <div className="doc-banner">
          <img src={h.img} alt={h.alt} className="blend-bg" width={760} height={570} />
          <div className="blend-scrim" aria-hidden="true" />
          <div className="doc-banner-copy">
            <h1>{h.title}</h1>
            <p className="doc-intro">{h.intro}</p>
            {active !== 'credits' && <p className="doc-updated">Updated {LAST_UPDATED}</p>}
          </div>
        </div>

        <nav className="doc-tabs" aria-label="Information pages">
          {TABS.map((t) => (
            <Link key={t.key} to={t.to} className={`doc-tab${active === t.key ? ' on' : ''}`} aria-current={active === t.key ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="doc-body">{children}</div>
      </div>
    </article>
  )
}

export function PrivacyPage() {
  return (
    <InfoLayout active="privacy">
      <div className="doc-glance">
        <article>
          <h3>No sign-in</h3>
          <p>Zero accounts, cookies, or trackers.</p>
        </article>
        <article>
          <h3>Local storage</h3>
          <p>Settings and pages stay in your browser.</p>
        </article>
        <article>
          <h3>Private camera</h3>
          <p>Sign-language video stays on-device.</p>
        </article>
      </div>
      <div className="faq">
        <details open>
          <summary>Photos, questions &amp; Google Gemini</summary>
          <p>
            Photos are shrunk locally and sent to Google Gemini to be read, then forgotten by our server.
            Offline questions search the saved page locally. Never photograph private documents. Hosted by <Who />.
          </p>
        </details>
        <details>
          <summary>Browser data &amp; clearing history</summary>
          <p>
            Settings, saved pages, step progress, parked thoughts, and About Me cards stay in your browser; mood check-ins are never saved.
            Clear data anytime in Settings.
          </p>
        </details>
      </div>
      <div className="doc-foot">
        <Contact />
      </div>
    </InfoLayout>
  )
}

export function TermsPage() {
  return (
    <InfoLayout active="terms">
      <div className="doc-glance">
        <article>
          <h3>Study helper</h3>
          <p>Prototype learning aid — not medical advice.</p>
        </article>
        <article>
          <h3>Check important work</h3>
          <p>AI can misread handwriting or diagrams.</p>
        </article>
        <article>
          <h3>Right to upload</h3>
          <p>Only scan study pages you may use.</p>
        </article>
      </div>
      <div className="faq">
        <details open>
          <summary>AI &amp; practice notes</summary>
          <p>
            Gemini AI and built-in Class 5–9 notes can contain errors and are not official textbooks.
            Always double-check key facts with a teacher.
          </p>
        </details>
        <details>
          <summary>Fair use &amp; availability</summary>
          <p>
            {SITE_NAME} is provided as-is by <Who />. Do not send automated spam requests.
          </p>
        </details>
      </div>
      <div className="doc-foot">
        <Contact />
      </div>
    </InfoLayout>
  )
}

export function AccessibilityPage() {
  return (
    <InfoLayout active="accessibility">
      <div className="doc-glance">
        <article>
          <h3>Four modes</h3>
          <p>Listen, Read, Tap, and Focus adapt one page.</p>
        </article>
        <article>
          <h3>Zero timers</h3>
          <p>No countdowns. Pause or skip anytime.</p>
        </article>
        <article>
          <h3>Keyboard &amp; switch</h3>
          <p>44 px+ targets, switch scan, voice, and ASL.</p>
        </article>
      </div>
      <div className="faq">
        <details open>
          <summary>Built-in access features</summary>
          <p>
            Text scaling, easy-read font, wide spacing, background tints, high contrast, dimming, Calm mode,
            steady taps, 6 languages, mood check-in, and 5-4-3-2-1 grounding.
          </p>
        </details>
        <details>
          <summary>Testing &amp; limits</summary>
          <p>
            Checked automatically with axe-core; real-student testing is still pending.
            ASL sign input reads static letters (not J/Z). Device TTS voices vary.
          </p>
        </details>
      </div>
      <div className="doc-foot">
        <Contact />
      </div>
    </InfoLayout>
  )
}

const CREDITS: { name: string; use: string; licence: string; href: string }[] = [
  { name: 'MediaPipe Tasks Vision', use: 'On-device hand tracking for sign language', licence: 'Apache-2.0', href: 'https://github.com/google-ai-edge/mediapipe' },
  { name: 'sign-language-translator', use: 'ASL alphabet model & normalization', licence: 'MIT', href: 'https://github.com/prabhnoorsinngh/sign-language-translator' },
  { name: 'Google Gemini API', use: 'Reads photos and answers questions', licence: 'Google API terms', href: 'https://ai.google.dev/gemini-api/terms' },
  { name: 'React, Vite, Zustand, Zod & idb-keyval', use: 'UI, bundling, state, validation & offline storage', licence: 'MIT / Apache-2.0', href: 'https://react.dev' },
  { name: 'Inter, Atkinson Hyperlegible & Noto Devanagari', use: 'Accessible UI, low-vision & Hindi fonts', licence: 'SIL OFL 1.1', href: 'https://brailleinstitute.org/freefont' },
]

export function CreditsPage() {
  return (
    <InfoLayout active="credits">
      <ul className="credits">
        {CREDITS.map((c) => (
          <li key={c.name}>
            <h2>
              <a href={c.href} target="_blank" rel="noreferrer noopener">
                {c.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </h2>
            <p>{c.use} · {c.licence}</p>
          </li>
        ))}
      </ul>
      <p>Built-in practice notes are original content (not NCERT textbooks).</p>
    </InfoLayout>
  )
}

export function NotFoundPage() {
  return (
    <section className="doc notfound">
      <div className="container narrow">
        <div className="doc-banner centered">
          <img src={withBase('/images/capture-scan.jpg')} alt="Hands framing a page" className="blend-bg" width={760} height={570} />
          <div className="blend-scrim" aria-hidden="true" />
          <div className="doc-banner-copy">
            <h1>Page not found</h1>
            <p className="doc-intro">Head back home or open AnyPage.</p>
            <div className="hero-cta">
              <Link className="s-btn s-primary" to="/">
                Home
              </Link>
              <Link className="s-btn s-ghost" to="/app">
                Open App
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
