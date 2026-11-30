import { useEffect, useId, useRef, useState } from 'react'
import { usePrefs } from '../shared/prefs'
import {
  HARD,
  LEARN_BEST,
  PLEASE,
  aboutMeSections,
  aboutMeText,
  aboutMeTitle,
  deleteAboutMe,
  isAboutMeEmpty,
  loadAboutMe,
  saveAboutMe,
  suggestedAboutMe,
  toggleItem,
  type AboutMe,
} from '../shared/aboutMe'
import { I } from './Icons'

function ChipGroup({ legend, options, value, onChange }: { legend: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="am-group">
      <legend>{legend}</legend>
      <div className="seg am-chips">
        {options.map((o) => (
          <label key={o} className={value.includes(o) ? 'on' : ''}>
            <input type="checkbox" checked={value.includes(o)} onChange={() => onChange(toggleItem(value, o))} />
            <span>
              {value.includes(o) ? '✓ ' : ''}
              {o}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The card itself, big and plain, for showing to a teacher or printing. */
function Card({ a }: { a: AboutMe }) {
  return (
    <article className="am-card" aria-label={aboutMeTitle(a)}>
      <h3>{aboutMeTitle(a)}</h3>
      {aboutMeSections(a).map((s) => (
        <section key={s.title}>
          <h4>{s.title}</h4>
          <ul>
            {s.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="am-foot">Made by me with AnyPage.</p>
    </article>
  )
}

/**
 * "About me" card. The student says how they learn and what helps, then shows it to a teacher or prints it.
 * It is saved on this device only.
 */
export function AboutMeDialog({ onClose }: { onClose: () => void }) {
  const { profile, interest } = usePrefs()
  const [a, setA] = useState<AboutMe>(() => loadAboutMe() ?? suggestedAboutMe(profile, interest))
  const [view, setView] = useState<'edit' | 'show'>(() => (loadAboutMe() && !isAboutMeEmpty(loadAboutMe()!) ? 'show' : 'edit'))
  const [status, setStatus] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const nameId = useId()
  const goodId = useId()
  const extraId = useId()

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  const update = (patch: Partial<AboutMe>) => {
    const next = { ...a, ...patch }
    setA(next)
    saveAboutMe(next)
    setStatus('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(aboutMeText(a))
      setStatus('Copied. You can paste it into a message.')
    } catch {
      setStatus('Copying is not allowed here. You can print the card instead.')
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div ref={ref} className="dialog am" role="dialog" aria-modal="true" aria-labelledby="am-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="am-head">
          <h2 id="am-title">
            <I n="card" /> About me card
          </h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close About me card">
            <I n="close" /> Close
          </button>
        </div>

        {view === 'show' ? (
          <>
            <p className="muted">Show a teacher or print. Saved on your device.</p>
            <Card a={a} />
            <div className="am-actions">
              <button className="btn btn-primary" onClick={() => setView('edit')}>
                Edit
              </button>
              <button className="btn" onClick={() => window.print()}>
                <I n="print" /> Print
              </button>
              <button className="btn" onClick={() => void copy()}>
                Copy
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Share what helps you learn. Saved only on this device.</p>
            <div className="am-field">
              <label htmlFor={nameId}>Name (optional)</label>
              <input id={nameId} className="select" type="text" maxLength={60} value={a.name} onChange={(e) => update({ name: e.target.value })} />
            </div>
            <div className="am-field">
              <label htmlFor={goodId}>Things I like</label>
              <input id={goodId} className="select" type="text" maxLength={400} value={a.strengths} placeholder="Drawing, cricket, science…" onChange={(e) => update({ strengths: e.target.value })} />
            </div>
            <ChipGroup legend="I learn best with" options={LEARN_BEST} value={a.learnBest} onChange={(v) => update({ learnBest: v })} />
            <ChipGroup legend="Please" options={PLEASE} value={a.please} onChange={(v) => update({ please: v })} />
            <ChipGroup legend="What feels hard" options={HARD} value={a.hard} onChange={(v) => update({ hard: v })} />
            <div className="am-field">
              <label htmlFor={extraId}>Anything else</label>
              <textarea id={extraId} className="select am-text" maxLength={600} rows={3} value={a.extra} onChange={(e) => update({ extra: e.target.value })} />
            </div>
            <div className="am-actions">
              <button className="btn btn-primary" onClick={() => setView('show')} disabled={isAboutMeEmpty(a)}>
                Show card
              </button>
              <button
                className="btn"
                onClick={() => {
                  const fresh = suggestedAboutMe(profile, interest)
                  setA(fresh)
                  saveAboutMe(fresh)
                  setStatus('Reset to suggestions.')
                }}
              >
                Reset
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  deleteAboutMe()
                  setA(suggestedAboutMe(null))
                  setStatus('Deleted.')
                }}
              >
                Delete
              </button>
            </div>
          </>
        )}
        <p className="am-status" role="status" aria-live="polite">
          {status}
        </p>
      </div>
      {/* A clean copy used only when printing. */}
      <div className="am-print" aria-hidden="true">
        <Card a={a} />
      </div>
    </div>
  )
}
