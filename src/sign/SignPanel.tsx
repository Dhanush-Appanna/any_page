import { useState } from 'react'
import type { PageModel } from '../core/pageModel'
import { askOffline, askPage } from '../core/client'
import { speak } from '../shared/speech'
import { usePrefs } from '../shared/prefs'
import { haptic } from '../shared/haptics'
import { SignCamera } from './SignCamera'
import { applySign } from './stabilizer'
import { I } from '../ui/Icons'
import { withBase } from '../site/base'

/** One-tap phrases a non-speaking student can have said aloud straight away. */
export const QUICK_PHRASES = ['Yes', 'No', 'Help, please', 'I need a break', 'Please repeat that', 'I do not understand', 'Thank you']

/**
 * Fingerspell in ASL and see it as text, then either say it aloud (for people who do not sign) or,
 * when a page is open, ask a question about that page and get a written answer.
 */
export default function SignPanel({ model, onClose }: { model?: PageModel; onClose: () => void }) {
  const lang = usePrefs((s) => s.lang)
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)

  const onCommit = (label: string) => {
    haptic.tap()
    setText((t) => applySign(t, label))
  }

  async function ask() {
    const q = text.trim().toLowerCase()
    if (!q || !model) return
    setBusy(true)
    setAnswer('')
    try {
      setAnswer(await askPage(model, q))
    } catch {
      setAnswer(askOffline(model, q))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="sign-panel" aria-label="Sign language input">
      <div className="sign-head visual-blend-panel">
        <img src={withBase('/images/sign-hands.jpg')} alt="" className="blend-bg blend-soft" width={760} height={570} />
        <div className="blend-panel-scrim" aria-hidden="true" />
        <div className="sign-title-wrap">
          <div>
            <h2>{model ? 'Sign to ask' : 'Sign language'}</h2>
            <p className="muted">Hold each letter steady to spell.</p>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <SignCamera onCommit={onCommit} hint="Face camera in good light, one hand in view." />

      <div className="sign-text" aria-live="polite">
        {text ? text : <span className="muted">Signed letters appear here…</span>}
      </div>
      <div className="sign-actions">
        <button className="btn" onClick={() => setText((t) => applySign(t, 'space'))}>
          Space
        </button>
        <button className="btn" onClick={() => setText((t) => applySign(t, 'del'))}>
          Delete
        </button>
        <button className="btn" onClick={() => setText('')}>
          Clear
        </button>
        <button className="btn btn-primary" disabled={!text.trim()} onClick={() => void speak(text.toLowerCase(), { lang })}>
          <I n="speaker" /> Speak
        </button>
        {model && (
          <button className="btn" disabled={!text.trim() || busy} onClick={ask}>
            {busy ? 'Thinking…' : 'Ask'}
          </button>
        )}
      </div>
      {answer && (
        <p className="sign-answer" role="status">
          {answer}
        </p>
      )}

      <div className="phrases">
        <h3>Quick phrases</h3>
        <div className="phrase-row">
          {QUICK_PHRASES.map((p) => (
            <button key={p} className="btn phrase" onClick={() => void speak(p, { lang })}>
              {p}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
