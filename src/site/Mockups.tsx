import { LensIcon } from '../ui/Icons'

/** Static, decorative previews of the product used on the landing page (no images: they stay sharp and load instantly). */

export function PaperMock() {
  return (
    <div className="mk-paper" aria-hidden="true">
      <div className="mk-paper-title">The Food Chain</div>
      <span className="mk-line" style={{ width: '92%' }} />
      <span className="mk-line" style={{ width: '84%' }} />
      <span className="mk-line" style={{ width: '58%' }} />
      <div className="mk-chain">
        {['Grass', 'Grasshopper', 'Frog', 'Snake'].map((n, i) => (
          <span key={n} className="mk-chain-node" data-i={i}>
            {n}
          </span>
        ))}
      </div>
      <span className="mk-line" style={{ width: '88%' }} />
      <span className="mk-line" style={{ width: '70%' }} />
    </div>
  )
}

function Head({ lens, label }: { lens: 'listen' | 'read' | 'tap' | 'focus'; label: string }) {
  return (
    <div className="mk-head" data-lens={lens}>
      <span className="mk-badge">
        <LensIcon lens={lens} size={16} />
      </span>
      <strong>{label}</strong>
    </div>
  )
}

export function ListenMock() {
  return (
    <div className="mk-card" aria-hidden="true">
      <Head lens="listen" label="Listen" />
      <div className="mk-wave">
        {Array.from({ length: 22 }).map((_, i) => (
          <i key={i} style={{ height: `${22 + ((i * 37) % 55)}%`, animationDelay: `${(i % 7) * 0.12}s` }} />
        ))}
      </div>
      <p className="mk-said">“Grass is eaten by the grasshopper, which is eaten by the frog…”</p>
      <div className="mk-qa">
        <span className="mk-q">What eats the frog?</span>
        <span className="mk-a">The snake.</span>
      </div>
    </div>
  )
}

export function ReadMock() {
  return (
    <div className="mk-card" aria-hidden="true">
      <Head lens="read" label="Read" />
      <p className="mk-text">
        Grass is a <mark>producer</mark> because it makes its own food. The frog is a <mark>consumer</mark>.
      </p>
      <div className="mk-map">
        <span>Grass</span>
        <b />
        <span>Grasshopper</span>
        <b />
        <span>Frog</span>
      </div>
    </div>
  )
}

export function TapMock() {
  return (
    <div className="mk-card" aria-hidden="true">
      <Head lens="tap" label="Tap" />
      <p className="mk-quiz-q">What eats the frog?</p>
      <div className="mk-tiles">
        <span>A · Grass</span>
        <span className="on">B · The snake</span>
        <span>C · Nothing</span>
        <span>D · Grasshopper</span>
      </div>
    </div>
  )
}

export function FocusMock() {
  return (
    <div className="mk-card" aria-hidden="true">
      <Head lens="focus" label="Focus" />
      <div className="mk-progress">
        <span style={{ width: '33%' }} />
      </div>
      <p className="mk-step">Step 2 of 6</p>
      <p className="mk-text">
        Animals get <mark>energy</mark> by eating plants or other animals.
      </p>
      <span className="mk-done">Done, next</span>
    </div>
  )
}
