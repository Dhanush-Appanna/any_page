import { useEffect, useState } from 'react'

const STEPS = [
  'Looking at page…',
  'Reading words…',
  'Finding diagrams…',
  'Picking key words…',
  'Writing summary…',
  'Making quiz…',
]

/** Friendly wait screen: the AI takes ~10 seconds, so show what is happening instead of a bare spinner. */
export function Processing({ preview, onCancel }: { preview?: string; onCancel?: () => void }) {
  const [i, setI] = useState(0)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => {
      setI((n) => Math.min(n + 1, STEPS.length - 1))
    }, 2200)
    const s = window.setInterval(() => setSeconds((n) => n + 1), 1000)
    return () => {
      window.clearInterval(t)
      window.clearInterval(s)
    }
  }, [])
  return (
    <div className="processing" role="status" aria-live="polite">
      <div className="scan-card" aria-hidden="true">
        <div className="scan-lines">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="scan-beam" />
      </div>
      <p className="processing-step">{STEPS[i]}</p>
      <div className="processing-dots" aria-hidden="true">
        {STEPS.map((_, n) => (
          <span key={n} className={n <= i ? 'on' : ''} />
        ))}
      </div>
      {seconds >= 12 && (
        <p className="muted processing-note" role="status">
          Still working. Pages with lots of text can take up to a minute. You can keep waiting, or stop and try again.
        </p>
      )}
      {preview && <p className="muted processing-note">{preview}</p>}
      {onCancel && (
        <button className="btn" onClick={onCancel}>
          Stop and go back
        </button>
      )}
    </div>
  )
}
