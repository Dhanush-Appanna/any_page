import { useState, type FormEvent } from 'react'
import { usePrefs } from '../shared/prefs'
import { PROFILES, profileById } from '../shared/profiles'
import { LESSON_CLASS_RANGE, LESSON_COUNT, LESSON_SUBJECTS } from '../lessons/meta'
import { I } from '../ui/Icons'
import { withBase } from './base'
import { AI_AVAILABLE } from './config'
import { PageDemo } from './PageDemo'
import { Link, navigate } from './router'
import { GoLink, SiteShell } from './SiteChrome'

const CLASS_RANGE = `Classes ${LESSON_CLASS_RANGE.min} to ${LESSON_CLASS_RANGE.max}`

const FACTS = [
  { icon: 'sliders', value: '4 modes', label: 'for the same page' },
  { icon: 'book', value: `${LESSON_COUNT} lessons`, label: `across ${LESSON_SUBJECTS.length} subjects` },
  { icon: 'card', value: `${PROFILES.length} profiles`, label: 'set everything up for you' },
] as const

const STEPS = [
  { icon: 'book', name: 'Step one', title: 'Open a page', text: AI_AVAILABLE
      ? 'Photograph a textbook, worksheet or whiteboard, or choose a lesson that is already there.'
      : 'Choose one of the built-in lessons, or open the sample page to see what happens to a photographed textbook.' },
  { icon: 'sliders', name: 'Step two', title: 'Choose how it reaches you', text: 'Hear it, read it, tap through it, or take it one step at a time. Change your mind whenever you like.' },
  { icon: 'check', name: 'Step three', title: 'Ask and check', text: 'Ask about the page by voice, typing or finger-spelling, then try a quiz with no timer and no score to lose.' },
] as const

const SUPPORTS = [
  {
    id: 'lessons',
    to: '/app?open=lessons',
    img: withBase('/images/lessons-books.jpg'),
    title: 'Lessons, ready to open',
    text: `${CLASS_RANGE}, from fractions to the food chain. They keep working without internet.`,
    cta: 'Browse lessons',
  },
  {
    id: 'sign',
    to: '/app?open=sign',
    img: withBase('/images/sign-hands.jpg'),
    title: 'Ask by signing',
    text: 'Finger-spell a question in ASL. The camera video is read on your device and never sent anywhere.',
    cta: 'Try the sign camera',
  },
  {
    id: 'calm',
    to: '/app',
    img: withBase('/images/calm-breathe.jpg'),
    title: 'Pause when it is too much',
    text: 'One button quietens the screen, offers slow breathing, and makes everything simpler.',
    cta: 'Open the app',
  },
]

const FAQ = [
  ['Do I need an account?', 'No. There is no sign-in. Your settings, saved pages and progress stay in your own browser.'],
  ['Does it work without internet?', `Yes, after the first visit. All ${LESSON_COUNT} lessons, the sample page and anything you have saved open offline. Reading a new photo needs a connection.`],
  [
    'What happens to my photos?',
    AI_AVAILABLE
      ? 'The photo is shrunk on your device and sent to Google Gemini to be read. Our server does not keep it. Please do not photograph private documents.'
      : 'Reading new photos is not switched on for this site, so nothing is uploaded. You can open the sample page to see how a scanned page works.',
  ],
  ['Can I trust what it says?', 'Check anything important with a teacher. The AI can misread handwriting or diagrams, and the lessons are our own study notes, not official textbooks.'],
  ['Which phones and browsers work best?', 'Chrome on Android or a computer gives you everything. On iPhone, speaking a question may not work, but typing it always does.'],
]

/** "How do you learn best?": applies the matching profile, then opens the app already set up. */
function ProfileChooser() {
  const [id, setId] = useState('')
  const open = (e: FormEvent) => {
    e.preventDefault()
    const p = profileById(id)
    if (p) usePrefs.getState().applyProfile(p.id, p.lens, p.settings)
    navigate('/app')
  }
  return (
    <form className="chooser" onSubmit={open}>
      <label className="chooser-field">
        <span className="sr-only">Set AnyPage up for</span>
        <select value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Set it up for…</option>
          {PROFILES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <button className="s-btn s-primary s-lg" type="submit">
        Open AnyPage
      </button>
    </form>
  )
}

export function Landing() {
  return (
    <SiteShell>
      <section className="panel hero">
        <div className="hero-copy">
          <h1>Any page, your way.</h1>
          <p className="lead">
            AnyPage turns a textbook page into something you can hear, read, tap or take one calm step at a time. Built for students whose textbooks were not built for them.
          </p>
          <ProfileChooser />
          <ul className="ticks">
            {['Free', 'No sign-in', 'Lessons work offline'].map((t) => (
              <li key={t}>
                <I n="check" size={20} /> {t}
              </li>
            ))}
          </ul>
        </div>
        <img className="hero-art" src={withBase('/images/hero-study.jpg')} alt="A student points a phone at an open textbook, and headphones, diagrams and big buttons rise out of the page" width={960} height={717} />
      </section>

      <section className="panel start-band">
        <div>
          <h2>Not sure where to start?</h2>
          <p>Open our sample page and switch between all four modes. There is nothing to photograph.</p>
        </div>
        <GoLink to="/app?open=sample">Open the sample page</GoLink>
      </section>

      <section id="modes" className="section">
        <div className="container">
          <header className="section-head">
            <h2>One page, four ways in</h2>
            <p>This is the same textbook page each time. Choose a mode to see what changes.</p>
          </header>
          <PageDemo />
        </div>
      </section>

      <section className="panel facts" aria-label="AnyPage in numbers">
        <ul>
          {FACTS.map((f) => (
            <li key={f.value}>
              <I n={f.icon} size={44} />
              <p>
                <strong>{f.value}</strong>
                {f.label}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section id="lessons" className="section">
        <div className="container">
          <header className="section-head">
            <h2>Help that is already built in</h2>
          </header>
          <div className="support-grid">
            {SUPPORTS.map((s) => (
              <article key={s.id} id={s.id === 'lessons' ? undefined : s.id} className="support">
                <div className="support-art">
                  <img src={s.img} alt="" width={760} height={567} loading="lazy" />
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <GoLink to={s.to}>{s.cta}</GoLink>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="panel how">
        <h2>How it works</h2>
        <ol>
          {STEPS.map((s) => (
            <li key={s.name}>
              <span className="step-tag">{s.name}</span>
              <h3>
                <I n={s.icon} size={30} /> {s.title}
              </h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="faq" className="section">
        <div className="container narrow">
          <header className="section-head">
            <h2>Questions people ask</h2>
          </header>
          <div className="faq">
            {FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="panel closing">
        <h2>Open a page and see.</h2>
        <div className="closing-actions">
          <Link className="s-btn s-primary s-lg" to="/app">
            Open AnyPage
          </Link>
          <GoLink to="/app?open=lessons">Browse lessons</GoLink>
        </div>
      </section>
    </SiteShell>
  )
}
