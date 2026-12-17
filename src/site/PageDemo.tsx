import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { usePrefs, type Lens } from '../shared/prefs'
import { I, LensIcon } from '../ui/Icons'
import { GoLink } from './SiteChrome'

/** The home page's live example: one textbook page on the left, and what each mode makes of it on the right. */

function Paper() {
  return (
    <figure className="paper">
      <div className="paper-sheet">
        <p className="paper-title">The Food Chain</p>
        <p>Every living thing needs energy. Grass is a producer because it makes its own food from sunlight. A grasshopper eats the grass, a frog eats the grasshopper, and a snake eats the frog.</p>
        <div className="paper-chain">
          {['Grass', 'Grasshopper', 'Frog', 'Snake'].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <p>Animals that eat other living things are called consumers.</p>
      </div>
      <figcaption>The page in the textbook</figcaption>
    </figure>
  )
}

const ListenPreview = () => (
  <>
    <div className="wave" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <i key={i} style={{ height: `${24 + ((i * 37) % 68)}%` }} />
      ))}
    </div>
    <p className="pv-large">“A food chain with four steps. Grass is eaten by the grasshopper, which is eaten by the frog, which is eaten by the snake.”</p>
    <div className="pv-chat">
      <p>What eats the frog?</p>
      <p>The snake.</p>
    </div>
  </>
)

const ReadPreview = () => (
  <>
    <p className="pv-large">
      Grass is a <mark>producer</mark> because it makes its own food. The frog is a <mark>consumer</mark>.
    </p>
    <p className="pv-term">
      <strong>Producer</strong> A living thing that makes its own food.
    </p>
    <div className="pv-map">
      {['Grass', 'Grasshopper', 'Frog', 'Snake'].map((n, i) => (
        <span key={n}>
          {i > 0 && <I n="arrow" size={18} />}
          <b>{n}</b>
        </span>
      ))}
    </div>
  </>
)

const TapPreview = () => (
  <>
    <p className="pv-question">What eats the frog?</p>
    <ul className="pv-tiles">
      {['Grass', 'The snake', 'Nothing', 'The grasshopper'].map((t, i) => (
        <li key={t} className={i === 1 ? 'on' : undefined}>
          <span>{'ABCD'[i]}</span>
          {t}
        </li>
      ))}
    </ul>
  </>
)

const FocusPreview = () => (
  <>
    <div className="pv-progress">
      <span />
    </div>
    <p className="pv-step">Step 2 of 6</p>
    <p className="pv-large">
      A grasshopper gets its <mark>energy</mark> by eating grass.
    </p>
    <p className="pv-next">Next: what eats the grasshopper</p>
    <span className="pv-done">Done, next</span>
  </>
)

const MODES: { id: Lens; name: string; who: string; text: string; preview: ReactNode }[] = [
  { id: 'listen', name: 'Listen', who: 'For blind and low-vision students', text: 'Reads the page in order, describes the diagram in words, and answers questions out loud.', preview: <ListenPreview /> },
  { id: 'read', name: 'Read', who: 'For deaf and hard-of-hearing students', text: 'Clean text, key words explained, diagrams redrawn. Nothing depends on sound.', preview: <ReadPreview /> },
  { id: 'tap', name: 'Tap', who: 'For students with motor needs', text: 'The page becomes a quiz with very large buttons. Answer by touch, voice, sign or a single switch.', preview: <TapPreview /> },
  { id: 'focus', name: 'Focus', who: 'For ADHD, dyslexia, autism and learning differences', text: 'One small step on screen at a time, with a plain preview of what comes next.', preview: <FocusPreview /> },
]

export function PageDemo() {
  const [active, setActive] = useState<Lens>('listen')
  const tabs = useRef<Partial<Record<Lens, HTMLButtonElement | null>>>({})
  const mode = MODES.find((m) => m.id === active)!

  // Standard tab keys: arrows move between modes, Home and End jump to the ends.
  const onKey = (e: KeyboardEvent) => {
    const at = MODES.findIndex((m) => m.id === active)
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: MODES.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const id = MODES[(next + MODES.length) % MODES.length].id
    setActive(id)
    tabs.current[id]?.focus()
  }

  return (
    <div className="demo">
      <div className="demo-tabs" role="tablist" aria-label="Modes" onKeyDown={onKey}>
        {MODES.map((m) => (
          <button
            key={m.id}
            ref={(el) => {
              tabs.current[m.id] = el
            }}
            role="tab"
            id={`demo-tab-${m.id}`}
            aria-controls="demo-panel"
            aria-selected={m.id === active}
            tabIndex={m.id === active ? 0 : -1}
            onClick={() => setActive(m.id)}
          >
            <LensIcon lens={m.id} size={20} /> {m.name}
          </button>
        ))}
      </div>
      <div className="demo-stage" data-mode={active}>
        <Paper />
        <div className="demo-result" id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${active}`}>
          <div className="preview">{mode.preview}</div>
          <div className="demo-about">
            <div>
              <h3>{mode.who}</h3>
              <p>{mode.text}</p>
            </div>
            <GoLink to="/app?open=sample" onClick={() => usePrefs.getState().set({ lens: active, profile: null })}>
              Try it in {mode.name}
            </GoLink>
          </div>
        </div>
      </div>
    </div>
  )
}
