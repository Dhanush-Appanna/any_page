import { useEffect, useState } from 'react'
import { usePrefs, type Lens } from '../shared/prefs'
import { PROFILES, type Profile } from '../shared/profiles'
import { listen, speak, sttSupported, ttsSupported, stopSpeaking } from '../shared/speech'
import { chime } from '../shared/earcons'
import { Link } from '../site/router'
import { I, LensIcon, Logo } from './Icons'
import { withBase } from '../site/base'

const OPTIONS_SPEECH =
  'Welcome to AnyPage. Who is this for? ' +
  PROFILES.map((p) => `${p.label}.`).join(' ') +
  ' Say blind, deaf, non-speaking, motor, A D H D, dyslexia, autism, learning disability, or anxiety. Or press a button.'

/** Match what someone says to a profile. */
export function profileFromSpeech(t: string): Profile | null {
  const s = t.toLowerCase()
  const rules: [RegExp, string][] = [
    [/\b(non[- ]?speaking|mute|cannot speak|can't speak|speech)\b/, 'nonspeaking'],
    [/\b(blind|low vision|listen)\b/, 'blind'],
    [/\b(deaf|hard of hearing|hearing)\b/, 'deaf'],
    [/\b(motor|limb|hand|tap|switch)\b/, 'motor'],
    [/\b(adhd|a d h d|attention|focus)\b/, 'adhd'],
    [/\b(dyslexi\w*)\b/, 'dyslexia'],
    [/\b(autis\w*|sensory|calm)\b/, 'autism'],
    [/\b(learning|intellectual|easy read)\b/, 'learning'],
    [/\b(anxi\w*|worr\w*|nervous|stress\w*)\b/, 'anxiety'],
  ]
  for (const [re, id] of rules) if (re.test(s)) return PROFILES.find((p) => p.id === id) ?? null
  return null
}

const MODE_CARDS: { id: Lens; label: string; sub: string; img: string; alt: string }[] = [
  { id: 'listen', label: 'Listen', sub: 'Audio & voice', img: withBase('/images/mode-listen.jpg'), alt: 'Headphones with sound waves' },
  { id: 'read', label: 'Read', sub: 'Text & diagrams', img: withBase('/images/mode-read.jpg'), alt: 'Highlighted book and concept map' },
  { id: 'tap', label: 'Tap', sub: 'Big-button quiz', img: withBase('/images/mode-tap.jpg'), alt: 'Tablet with four large answer tiles' },
  { id: 'focus', label: 'Focus', sub: 'Calm step by step', img: withBase('/images/mode-focus.jpg'), alt: 'Quiet desk with step cards' },
]

const LENS_LABEL: Record<Lens, string> = { listen: 'Listen', read: 'Read', tap: 'Tap', focus: 'Focus' }

export function Onboarding({ onDone }: { onDone: () => void; onOpenSign?: () => void }) {
  const apply = usePrefs((s) => s.applyProfile)
  const setPrefs = usePrefs((s) => s.set)
  const [more, setMore] = useState(false)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [reading, setReading] = useState(false)

  useEffect(() => () => stopSpeaking(), [])

  const choose = (p: Profile) => {
    stopSpeaking()
    apply(p.id, p.lens, p.settings)
    onDone()
  }

  const pickLens = (lens: Lens) => {
    stopSpeaking()
    setPrefs({ lens, profile: null })
    onDone()
  }

  async function sayIt() {
    stopSpeaking()
    chime.listening()
    setListening(true)
    const l = listen()
    const text = await l.result
    setListening(false)
    setHeard(text)
    const p = profileFromSpeech(text)
    if (p) choose(p)
    else void speak("Sorry, I didn't catch that. Say blind, deaf, non-speaking, motor, A D H D, dyslexia, autism, learning disability, or anxiety.")
  }

  async function readAloud() {
    if (reading) {
      stopSpeaking()
      setReading(false)
      return
    }
    setReading(true)
    await speak(OPTIONS_SPEECH)
    setReading(false)
  }

  return (
    <div className="choose" data-lens="welcome">
      <header className="choose-top">
        <Link className="choose-brand" to="/" aria-label="AnyPage home">
          <Logo size={30} />
          <span>AnyPage</span>
        </Link>
        <button className="choose-skip" onClick={() => pickLens('read')}>
          Skip <I n="arrow" size={16} />
        </button>
      </header>

      <main className="choose-main">
        <h1>Pick a mode</h1>
        <p className="choose-sub">Switch anytime inside the app.</p>

        <div className="lens-art-grid" role="group" aria-label="Choose a learning mode">
          {MODE_CARDS.map((m) => (
            <button key={m.id} className="lens-art-card blended" data-lens={m.id} onClick={() => pickLens(m.id)}>
              <img src={m.img} alt={m.alt} className="blend-bg" width={720} height={540} />
              <span className="blend-scrim" aria-hidden="true" />
              <span className="lens-art-foot">
                <span className="pick-icon">
                  <LensIcon lens={m.id} size={20} />
                </span>
                <span className="pick-text">
                  <span className="pick-name">{m.label}</span>
                  <span className="pick-who">{m.sub}</span>
                </span>
              </span>
            </button>
          ))}
        </div>

        <div className="choose-tools">
          <button className="s-btn s-ghost" aria-expanded={more} onClick={() => setMore((v) => !v)}>
            {more ? 'Hide presets' : 'Accessibility presets'}
          </button>
          {ttsSupported && (
            <button className="s-btn s-ghost" onClick={readAloud} aria-pressed={reading}>
              <I n={reading ? 'stop' : 'speaker'} /> {reading ? 'Stop' : 'Read aloud'}
            </button>
          )}
          {sttSupported && (
            <button className="s-btn s-ghost" onClick={sayIt} aria-live="polite">
              <I n="mic" /> {listening ? 'Listening…' : 'Speak'}
            </button>
          )}
        </div>

        {more && (
          <div className="choose-grid" role="group" aria-label="Choose a profile preset">
            {PROFILES.map((p) => (
              <button key={p.id} className="pick compact" data-lens={p.lens} onClick={() => choose(p)}>
                <span className="pick-icon">
                  <LensIcon lens={p.lens} size={18} />
                </span>
                <span className="pick-text">
                  <span className="pick-name">{p.label}</span>
                  <span className="pick-who">{LENS_LABEL[p.lens]}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {heard && <p className="choose-heard">Heard: “{heard}”</p>}
      </main>
    </div>
  )
}
