import { usePrefs } from '../shared/prefs'
import { LESSON_CLASS_RANGE, LESSON_COUNT, LESSON_SUBJECTS } from '../lessons/meta'
import { I, LensIcon } from '../ui/Icons'
import { Link } from './router'
import { SiteShell } from './SiteChrome'
import './site.css'
import { withBase } from './base'

const CLASS_RANGE = `Classes ${LESSON_CLASS_RANGE.min}–${LESSON_CLASS_RANGE.max}`

const MODES = [
  {
    id: 'listen' as const,
    name: 'Listen',
    who: 'Blind · Audio',
    text: 'Reads aloud, describes diagrams, answers voice questions.',
    img: withBase('/images/mode-listen.jpg'),
    alt: 'Headphones with sound waves rising from a book',
  },
  {
    id: 'read' as const,
    name: 'Read',
    who: 'Deaf · Visual',
    text: 'Clear text, key terms, concept maps, and live board.',
    img: withBase('/images/mode-read.jpg'),
    alt: 'Open book with highlighted text and concept map bubbles',
  },
  {
    id: 'tap' as const,
    name: 'Tap',
    who: 'Motor · Big tiles',
    text: 'Large quiz tiles with voice, ASL sign, and switch scan.',
    img: withBase('/images/mode-tap.jpg'),
    alt: 'Tablet displaying four rounded pastel answer tiles',
  },
  {
    id: 'focus' as const,
    name: 'Focus',
    who: 'ADHD · Dyslexia',
    text: 'One calm step at a time with easy font and reading ruler.',
    img: withBase('/images/mode-focus.jpg'),
    alt: 'Calm study desk with lamp and neat stacked step cards',
  },
]

const FAQ = [
  ['Do I need an account?', 'No. Everything stays saved on your device.'],
  ['Does it work offline?', 'All 15 lessons and saved pages open offline.'],
  ['What happens to photos?', 'Photos are read by Google Gemini and never saved on our server.'],
]

export function Landing() {
  const chooseMode = (lens: (typeof MODES)[number]['id']) => {
    usePrefs.getState().set({ lens, profile: null })
  }

  return (
    <SiteShell>
      <section className="hero">
        <div className="container">
          <div className="hero-stage">
            <img
              src={withBase('/images/hero-study.jpg')}
              alt="Student pointing a phone camera at an open book"
              className="hero-bg"
              width={960}
              height={720}
            />
            <div className="hero-scrim" aria-hidden="true" />
            <div className="hero-copy">
              <h1>Any page, your way.</h1>
              <p className="hero-sub">
                Snap a textbook page or open a lesson. Learn by listening, reading, tapping, or taking one calm step at a time.
              </p>
              <div className="hero-cta">
                <Link className="s-btn s-primary s-lg" to="/app">
                  Open AnyPage <I n="arrow" size={18} />
                </Link>
              </div>
              <p className="hero-meta">Free · No sign-in · Works offline</p>
            </div>
          </div>
        </div>
      </section>

      <section id="modes" className="section">
        <div className="container">
          <header className="section-head">
            <h2>Four ways to learn</h2>
            <p className="section-sub">Click any mode to jump straight in.</p>
          </header>
          <div className="mode-grid">
            {MODES.map((m) => (
              <Link
                key={m.id}
                to="/app"
                className="mode-card blended"
                data-lens={m.id}
                onClick={() => chooseMode(m.id)}
              >
                <img src={m.img} alt={m.alt} className="blend-bg" width={720} height={540} loading="lazy" />
                <div className="blend-scrim" aria-hidden="true" />
                <div className="mode-body">
                  <div className="mode-top">
                    <span className="mode-icon">
                      <LensIcon lens={m.id} size={20} />
                    </span>
                    <div>
                      <h3>{m.name}</h3>
                      <p className="mode-who">{m.who}</p>
                    </div>
                  </div>
                  <p>{m.text}</p>
                </div>
              </Link>
            ))}
          </div>

          <div className="feature-pair" id="lessons">
            <Link to="/app?open=lessons" className="feature-blend" id="lessons-card">
              <img src={withBase('/images/lessons-books.jpg')} alt="Stacked school notebooks and science icons" className="blend-bg" width={760} height={570} loading="lazy" />
              <div className="blend-scrim" aria-hidden="true" />
              <div className="feature-blend-body">
                <h3>{LESSON_COUNT} offline lessons</h3>
                <p>{CLASS_RANGE} across {LESSON_SUBJECTS.length} subjects.</p>
                <span className="inline-go">
                  Browse lessons <I n="arrow" size={16} />
                </span>
              </div>
            </Link>

            <Link to="/app?open=sign" className="feature-blend" id="sign">
              <img src={withBase('/images/sign-hands.jpg')} alt="Hands signing in front of a tablet" className="blend-bg" width={760} height={570} loading="lazy" />
              <div className="blend-scrim" aria-hidden="true" />
              <div className="feature-blend-body">
                <h3>Sign to ask &amp; answer</h3>
                <p>Private on-device ASL recognition via camera.</p>
                <span className="inline-go">
                  Try sign camera <I n="arrow" size={16} />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section id="faq" className="section soft">
        <div className="container narrow">
          <header className="section-head">
            <h2>Quick answers</h2>
          </header>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </SiteShell>
  )
}
